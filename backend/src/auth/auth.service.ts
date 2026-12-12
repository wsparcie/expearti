import { AuthTokenType, Role, User } from "@prisma/client";
import { compare, hash } from "bcrypt";
import { createHash, randomBytes } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

import { AuditService } from "../audit/audit.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import { CreateUserDto } from "../user/dto/create-user.dto";
import { UserMetadata, userToMetadata } from "../user/dto/user-metadata.dto";
import { UserService } from "../user/user.service";
import { ResponseDto } from "./dto/response.dto";

interface TokenPayload {
  email: string;
  role: Role;
  type: "access" | "refresh";
  version: number;
}

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly database: DatabaseService,
    private readonly emailQueue: EmailQueueService,
    private readonly audit: AuditService,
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
    version: number,
    family?: string,
  ): Promise<ResponseDto> {
    const [token, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { email, role, type: "access", version } satisfies TokenPayload,
        { subject: email, expiresIn: this.accessExpiresIn },
      ),
      this.jwtService.signAsync(
        { email, role, type: "refresh", version } satisfies TokenPayload,
        { subject: email, expiresIn: this.refreshExpiresIn },
      ),
    ]);
    await this.storeRefreshToken(refreshToken, email, family);
    return { token, refreshToken };
  }

  /**
   * Persists a hashed record of an issued refresh token so the token can be
   * rotated on every use and re-use can be detected. `family` groups a chain
   * of rotations so the whole chain can be revoked on suspected theft.
   */
  private async storeRefreshToken(
    refreshToken: string,
    email: string,
    family?: string,
  ): Promise<void> {
    const exp = this.jwtService.decode<{ exp?: number } | null>(
      refreshToken,
    )?.exp;
    const expiresAt =
      exp === undefined
        ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        : new Date(exp * 1000);
    await this.database.refreshToken.create({
      data: {
        tokenHash: this.hashToken(refreshToken),
        family: family ?? randomBytes(16).toString("hex"),
        expiresAt,
        userId: email,
      },
    });
  }

  private async revokeRefreshTokens(
    email: string,
    family?: string,
  ): Promise<void> {
    await this.database.refreshToken.updateMany({
      where: {
        userId: email,
        ...(family !== undefined && { family }),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  async validateToken(token: string): Promise<UserMetadata> {
    const payload = await this.verify(token, "access");
    const user = await this.loadUser(payload.email);
    if (user.tokenVersion !== payload.version) {
      throw new UnauthorizedException("Invalid or expired token");
    }
    return userToMetadata(user);
  }

  async refresh(refreshToken: string): Promise<ResponseDto> {
    const payload = await this.verify(refreshToken, "refresh");
    const user = await this.loadUser(payload.email);
    if (user.tokenVersion !== payload.version) {
      throw new UnauthorizedException("Invalid or expired token");
    }
    const record = await this.database.refreshToken.findUnique({
      where: { tokenHash: this.hashToken(refreshToken) },
    });
    if (record === null) {
      throw new UnauthorizedException("Invalid or expired token");
    }
    if (record.revokedAt !== null) {
      throw new UnauthorizedException("Invalid or expired token");
    }
    if (record.usedAt !== null) {
      // A rotated token was presented again: treat it as theft, revoke the
      // whole rotation chain and every session for the account.
      await this.revokeRefreshTokens(user.email, record.family);
      await this.userService.bumpTokenVersion(user.email);
      throw new UnauthorizedException("Refresh token reuse detected");
    }
    await this.database.refreshToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return this.generateTokens(
      user.email,
      user.role,
      user.tokenVersion,
      record.family,
    );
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

  private async loadUser(email: string): Promise<User> {
    let user: User;
    try {
      user = await this.userService.findOne(email);
    } catch {
      throw new UnauthorizedException("Invalid token: user not found");
    }
    if (user.isArchived) {
      throw new UnauthorizedException("Account is deactivated");
    }
    return user;
  }

  async signIn(
    email: string,
    password: string,
    ip?: string,
  ): Promise<ResponseDto> {
    let user: User;
    try {
      user = await this.findActiveUser(email);
    } catch (error) {
      await this.audit.record({
        action: "auth.login.failure",
        actor: email,
        ip: ip ?? null,
        metadata: { reason: "unknown_or_archived" },
      });
      throw error;
    }
    const now = new Date();
    if (
      user.lockedUntil !== null &&
      user.lockedUntil.getTime() > now.getTime()
    ) {
      await this.audit.record({
        action: "auth.login.locked",
        actor: user.email,
        ip: ip ?? null,
      });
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
      await this.audit.record({
        action: "auth.login.failure",
        actor: user.email,
        ip: ip ?? null,
        metadata: { reason: "bad_password" },
      });
      throw new UnauthorizedException();
    }
    if (!user.emailVerified) {
      await this.audit.record({
        action: "auth.login.failure",
        actor: user.email,
        ip: ip ?? null,
        metadata: { reason: "email_unverified" },
      });
      throw new UnauthorizedException(
        "Email not verified. Check your inbox for a verification link.",
      );
    }
    await this.userService.recordSuccessfulLogin(user.email);
    await this.audit.record({
      action: "auth.login.success",
      actor: user.email,
      ip: ip ?? null,
    });
    return this.generateTokens(user.email, user.role, user.tokenVersion);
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
    note?: string,
  ): Promise<{ message: string }> {
    const existingUser = await this.userService
      .findOne(email)
      .catch(() => null);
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
    await this.userService.create(createUserDto);
    try {
      await this.sendEmailVerification(email);
    } catch {}
    return {
      message:
        "Registration successful. Check your email to verify your account.",
    };
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private async issueToken(
    userId: string,
    type: AuthTokenType,
    ttlMs: number,
  ): Promise<string> {
    const token = randomBytes(32).toString("hex");
    await this.database.authToken.create({
      data: {
        type,
        tokenHash: this.hashToken(token),
        expiresAt: new Date(Date.now() + ttlMs),
        userId,
      },
    });
    return token;
  }

  private async consumeToken(token: string, type: AuthTokenType) {
    const record = await this.database.authToken.findUnique({
      where: { tokenHash: this.hashToken(token) },
    });
    if (
      record === null ||
      record.type !== type ||
      record.usedAt !== null ||
      record.expiresAt.getTime() < Date.now()
    ) {
      throw new BadRequestException("Invalid or expired token");
    }
    await this.database.authToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return record;
  }

  async sendEmailVerification(email: string): Promise<void> {
    const token = await this.issueToken(
      email,
      AuthTokenType.EMAIL_VERIFICATION,
      EMAIL_VERIFICATION_TTL_MS,
    );
    const link = `${process.env.APP_URL ?? "http://localhost:5173"}/auth/verify-email?token=${token}`;
    await this.emailQueue.addAuthEmailJob({
      to: email,
      subject: "Verify your email",
      text: `Confirm your email address by opening this link:\n\n${link}\n\nThe link expires in 24 hours.`,
    });
  }

  async resendVerification(email: string): Promise<void> {
    const user = await this.userService.findOne(email).catch(() => null);
    if (user === null || user.emailVerified) {
      return;
    }
    await this.sendEmailVerification(email);
  }

  async verifyEmail(token: string): Promise<void> {
    const record = await this.consumeToken(
      token,
      AuthTokenType.EMAIL_VERIFICATION,
    );
    await this.database.user.update({
      where: { email: record.userId },
      data: { emailVerified: true },
    });
    await this.audit.record({
      action: "auth.email.verified",
      actor: record.userId,
    });
  }

  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.userService.findOne(email).catch(() => null);
    if (user === null) {
      return;
    }
    const token = await this.issueToken(
      email,
      AuthTokenType.PASSWORD_RESET,
      PASSWORD_RESET_TTL_MS,
    );
    const link = `${process.env.APP_URL ?? "http://localhost:5173"}/auth/reset-password?token=${token}`;
    await this.emailQueue.addAuthEmailJob({
      to: email,
      subject: "Reset your password",
      text: `Reset your password by opening this link:\n\n${link}\n\nThe link expires in 1 hour. If you did not request this, ignore this email.`,
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const record = await this.consumeToken(token, AuthTokenType.PASSWORD_RESET);
    await this.database.user.update({
      where: { email: record.userId },
      data: {
        password: await hash(newPassword, 10),
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
    });
    await this.revokeRefreshTokens(record.userId);
    await this.audit.record({
      action: "auth.password.reset",
      actor: record.userId,
    });
  }

  /**
   * Invalidates every access/refresh token issued before this call for the
   * given account by bumping its token version. Called on logout so that a
   * stolen token cannot keep working after the user signs out. Tries the
   * access token first and falls back to the refresh token so an expired
   * access token does not leave a still-valid refresh token usable.
   */
  async revokeSession(
    accessToken: string | undefined,
    refreshToken?: string,
    ip?: string,
  ): Promise<void> {
    const candidates = [
      { token: accessToken, type: "access" as const },
      { token: refreshToken, type: "refresh" as const },
    ];
    for (const candidate of candidates) {
      if (candidate.token === undefined || candidate.token === "") {
        continue;
      }
      try {
        const payload = await this.verify(candidate.token, candidate.type);
        await this.userService.bumpTokenVersion(payload.email);
        await this.revokeRefreshTokens(payload.email);
        await this.audit.record({
          action: "auth.logout",
          actor: payload.email,
          ip: ip ?? null,
        });
        return;
      } catch {
        // try the next token type
      }
    }
  }

  private async findActiveUser(email: string): Promise<User> {
    let user: User;
    try {
      user = await this.userService.findOne(email);
    } catch {
      throw new UnauthorizedException();
    }
    if (user.isArchived) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
