import { compare } from "bcrypt";
import { Role, User } from "@prisma/client";

import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

import { CreateUserDto } from "../user/dto/create-user.dto";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { UserService } from "../user/user.service";
import { ResponseDto } from "./dto/response.dto";

interface TokenPayload {
  email: string;
  role: Role;
  type: "access" | "refresh";
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  private get accessExpiresIn(): string {
    return process.env.JWT_ACCESS_EXPIRES_IN ?? "15m";
  }

  private get refreshExpiresIn(): string {
    return process.env.JWT_REFRESH_EXPIRES_IN ?? "7d";
  }

  private async generateTokens(
    email: string,
    role: Role,
  ): Promise<ResponseDto> {
    const [token, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { email, role, type: "access" } satisfies TokenPayload,
        { subject: email, expiresIn: this.accessExpiresIn },
      ),
      this.jwtService.signAsync(
        { email, role, type: "refresh" } satisfies TokenPayload,
        { subject: email, expiresIn: this.refreshExpiresIn },
      ),
    ]);
    return { token, refreshToken };
  }

  async validateToken(token: string): Promise<UserMetadata> {
    const payload = await this.verify(token, "access");
    return this.loadUserMetadata(payload.email);
  }

  async refresh(refreshToken: string): Promise<ResponseDto> {
    const payload = await this.verify(refreshToken, "refresh");
    const user = await this.loadUserMetadata(payload.email);
    return this.generateTokens(user.email, user.role);
  }

  private async verify(
    token: string,
    expectedType: TokenPayload["type"],
  ): Promise<TokenPayload> {
    let payload: TokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }
    if (payload.type !== expectedType) {
      throw new UnauthorizedException("Invalid token type");
    }
    return payload;
  }

  private async loadUserMetadata(email: string): Promise<UserMetadata> {
    let user: UserMetadata;
    try {
      user = await this.userService.findOneMetadata(email);
    } catch {
      throw new UnauthorizedException("Invalid token: user not found");
    }
    if (user.isArchived) {
      throw new UnauthorizedException("Account is deactivated");
    }
    return user;
  }

  async signIn(email: string, password: string): Promise<ResponseDto> {
    const user = await this.findActiveUser(email);
    const now = new Date();
    if (user.lockedUntil !== null && user.lockedUntil.getTime() > now.getTime()) {
      // Same 401 as bad credentials: do not reveal that the account is locked.
      throw new UnauthorizedException();
    }
    let passwordMatches: boolean;
    try {
      passwordMatches = await compare(password, user.password);
    } catch {
      passwordMatches = false;
    }
    if (!passwordMatches) {
      await this.registerFailedLogin(user, now);
      throw new UnauthorizedException();
    }
    await this.userService.recordSuccessfulLogin(user.email);
    return this.generateTokens(user.email, user.role);
  }

  private async registerFailedLogin(user: User, now: Date): Promise<void> {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const maxAttempts = Number.parseInt(
      process.env.LOGIN_MAX_ATTEMPTS ?? "5",
      10,
    );
    if (attempts >= maxAttempts) {
      const lockMinutes = Number.parseInt(
        process.env.LOGIN_LOCK_MINUTES ?? "15",
        10,
      );
      await this.userService.lockAccount(
        user.email,
        new Date(now.getTime() + lockMinutes * 60_000),
      );
    } else {
      await this.userService.setFailedLoginAttempts(user.email, attempts);
    }
  }

  async signUp(
    email: string,
    username: string | undefined,
    password: string,
    note: string | undefined,
  ): Promise<ResponseDto> {
    const existingUser = await this.userService.findOne(email).catch(() => null);
    if (existingUser != null) {
      if (existingUser.isArchived) {
        throw new ConflictException("User with this email is archived");
      }
      throw new ConflictException("User with this email exists");
    }
    const createUserDto: CreateUserDto = {
      email,
      username,
      password,
      note,
    };
    const user = await this.userService.create(createUserDto);
    return this.generateTokens(user.email, user.role);
  }

  private async findActiveUser(email: string): Promise<User> {
    let user: User;
    try {
      user = await this.userService.findOne(email);
    } catch {
      // Same error for unknown email and wrong password: no user enumeration.
      throw new UnauthorizedException();
    }
    if (user.isArchived) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
