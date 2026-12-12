import { AuthTokenType, Role } from "@prisma/client";
import { compare, hash } from "bcrypt";

import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { AuditService } from "../audit/audit.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import { UserService } from "../user/user.service";
import { AuthService } from "./auth.service";

jest.mock("bcrypt", () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

const userMetadata: UserMetadata = {
  email: "test@imejl.pl",
  username: "testowy_uzytkownik",
  role: Role.USER,
  note: null,
  updatedAt: new Date(),
  createdAt: new Date(),
  isArchived: false,
};

const userWithPassword = {
  ...userMetadata,
  password: "hashed-password",
  lastLogin: new Date(),
  participantId: null,
  failedLoginAttempts: 0,
  lockedUntil: null,
  emailVerified: true,
  tokenVersion: 0,
};

describe("AuthService", () => {
  let service: AuthService;
  let jwtService: JwtService;

  const mockJwtService = {
    signAsync: jest.fn(),
    verifyAsync: jest.fn(),
    decode: jest.fn(() => ({ exp: Math.floor(Date.now() / 1000) + 3600 })),
  };

  const mockUserService = {
    findOne: jest.fn(),
    findOneMetadata: jest.fn(),
    create: jest.fn(),
    recordSuccessfulLogin: jest.fn(),
    setFailedLoginAttempts: jest.fn(),
    lockAccount: jest.fn(),
    bumpTokenVersion: jest.fn(),
  };

  const mockDatabase = {
    authToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    user: {
      update: jest.fn(),
    },
  };

  const mockEmailQueue = {
    addAuthEmailJob: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: DatabaseService,
          useValue: mockDatabase,
        },
        {
          provide: EmailQueueService,
          useValue: mockEmailQueue,
        },
        {
          provide: AuditService,
          useValue: { record: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("signIn", () => {
    it("should return access and refresh tokens on valid credentials", async () => {
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      (compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.signAsync
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");

      const result = await service.signIn("test@imejl.pl", "haslo");

      expect(result).toEqual({
        token: "access-token",
        refreshToken: "refresh-token",
      });
    });

    it("should throw 401 for unknown email without enumerating", async () => {
      mockUserService.findOne.mockRejectedValue(new Error("not found"));
      await expect(service.signIn("nobody@imejl.pl", "haslo")).rejects.toThrow(
        UnauthorizedException,
      );
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it("should throw 401 for wrong password", async () => {
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      (compare as jest.Mock).mockResolvedValue(false);
      await expect(service.signIn("test@imejl.pl", "zle")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw 401 for a valid password on an unverified account", async () => {
      mockUserService.findOne.mockResolvedValue({
        ...userWithPassword,
        emailVerified: false,
      });
      (compare as jest.Mock).mockResolvedValue(true);
      await expect(service.signIn("test@imejl.pl", "haslo")).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockUserService.recordSuccessfulLogin).not.toHaveBeenCalled();
    });

    it("should count a failed attempt", async () => {
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      (compare as jest.Mock).mockResolvedValue(false);
      await expect(service.signIn("test@imejl.pl", "zle")).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockUserService.setFailedLoginAttempts).toHaveBeenCalledWith(
        "test@imejl.pl",
        1,
      );
    });

    it("should lock the account after too many failed attempts", async () => {
      mockUserService.findOne.mockResolvedValue({
        ...userWithPassword,
        failedLoginAttempts: 4,
      });
      (compare as jest.Mock).mockResolvedValue(false);
      await expect(service.signIn("test@imejl.pl", "zle")).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockUserService.lockAccount).toHaveBeenCalledWith(
        "test@imejl.pl",
        expect.any(Date),
      );
    });

    it("should reject a locked account before checking the password", async () => {
      mockUserService.findOne.mockResolvedValue({
        ...userWithPassword,
        lockedUntil: new Date(Date.now() + 60_000),
      });
      (compare as jest.Mock).mockClear();
      await expect(service.signIn("test@imejl.pl", "haslo")).rejects.toThrow(
        UnauthorizedException,
      );
      expect(compare).not.toHaveBeenCalled();
    });

    it("should reset the counters on a successful login", async () => {
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      (compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.signAsync
        .mockResolvedValueOnce("access-token")
        .mockResolvedValueOnce("refresh-token");
      await service.signIn("test@imejl.pl", "haslo");
      expect(mockUserService.recordSuccessfulLogin).toHaveBeenCalledWith(
        "test@imejl.pl",
      );
    });
  });

  describe("validateToken", () => {
    it("should return user metadata for a valid access token", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "access",
        version: 0,
      });
      mockUserService.findOne.mockResolvedValue(userWithPassword);

      const result = await service.validateToken("valid-access-token");

      expect(result).toEqual(userMetadata);
      expect(jwtService.verifyAsync).toHaveBeenCalledWith("valid-access-token");
    });

    it("should reject a token whose version no longer matches", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "access",
        version: 1,
      });
      mockUserService.findOne.mockResolvedValue({
        ...userWithPassword,
        tokenVersion: 0,
      });
      await expect(service.validateToken("stale-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should reject a refresh token", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "refresh",
        version: 0,
      });
      await expect(service.validateToken("refresh-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should reject an invalid token", async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error("jwt malformed"));
      await expect(service.validateToken("garbage")).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe("refresh", () => {
    it("should rotate and issue a new token pair for a valid refresh token", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "refresh",
        version: 0,
      });
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      mockDatabase.refreshToken.findUnique.mockResolvedValue({
        id: "rt1",
        family: "fam-1",
        usedAt: null,
        revokedAt: null,
      });
      mockJwtService.signAsync
        .mockResolvedValueOnce("new-access-token")
        .mockResolvedValueOnce("new-refresh-token");

      const result = await service.refresh("valid-refresh-token");

      expect(result).toEqual({
        token: "new-access-token",
        refreshToken: "new-refresh-token",
      });
      expect(mockDatabase.refreshToken.update).toHaveBeenCalledWith({
        where: { id: "rt1" },
        data: { usedAt: expect.any(Date) },
      });
      expect(mockDatabase.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ family: "fam-1" }),
      });
    });

    it("should reject a refresh token whose version no longer matches", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "refresh",
        version: 1,
      });
      mockUserService.findOne.mockResolvedValue({
        ...userWithPassword,
        tokenVersion: 0,
      });
      await expect(service.refresh("stale-refresh-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should detect reuse of a rotated token and revoke the family", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "refresh",
        version: 0,
      });
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      mockDatabase.refreshToken.findUnique.mockResolvedValue({
        id: "rt1",
        family: "fam-1",
        usedAt: new Date(),
        revokedAt: null,
      });

      await expect(service.refresh("reused-token")).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockDatabase.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: "test@imejl.pl", family: "fam-1", revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(mockUserService.bumpTokenVersion).toHaveBeenCalledWith(
        "test@imejl.pl",
      );
    });
  });

  describe("signUp", () => {
    it("should create the user and return a message without issuing tokens", async () => {
      mockUserService.findOne.mockRejectedValue(new Error("not found"));
      mockUserService.create.mockResolvedValue(userMetadata);
      mockDatabase.authToken.create.mockResolvedValue({});

      const result = await service.signUp(
        "test@imejl.pl",
        "testowy",
        "Haslo123!",
      );

      expect(result).toEqual({ message: expect.any(String) });
      expect(jwtService.signAsync).not.toHaveBeenCalled();
      expect(mockUserService.create).toHaveBeenCalled();
    });

    it("should return the same message and not create a duplicate when the email already exists", async () => {
      mockUserService.findOne.mockResolvedValue(userWithPassword);

      const result = await service.signUp(
        "test@imejl.pl",
        "testowy",
        "Haslo123!",
      );

      expect(result).toEqual({ message: expect.any(String) });
      expect(mockUserService.create).not.toHaveBeenCalled();
      expect(mockEmailQueue.addAuthEmailJob).not.toHaveBeenCalled();
    });

    it("should not reveal whether an account exists when resending verification", async () => {
      mockUserService.findOne.mockRejectedValue(new Error("not found"));
      await expect(
        service.resendVerification("ghost@imejl.pl"),
      ).resolves.toBeUndefined();
      expect(mockEmailQueue.addAuthEmailJob).not.toHaveBeenCalled();
    });
  });

  describe("email verification and password reset", () => {
    const validRecord = (type: AuthTokenType) => ({
      id: "tok1",
      type,
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      userId: "test@imejl.pl",
    });

    it("should verify an email with a valid token", async () => {
      mockDatabase.authToken.findUnique.mockResolvedValue(
        validRecord(AuthTokenType.EMAIL_VERIFICATION),
      );
      await service.verifyEmail("raw-token");
      expect(mockDatabase.authToken.update).toHaveBeenCalledWith({
        where: { id: "tok1" },
        data: { usedAt: expect.any(Date) },
      });
      expect(mockDatabase.user.update).toHaveBeenCalledWith({
        where: { email: "test@imejl.pl" },
        data: { emailVerified: true },
      });
    });

    it("should reject a used or unknown token", async () => {
      mockDatabase.authToken.findUnique.mockResolvedValue(null);
      await expect(service.verifyEmail("bad")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should reject an expired token", async () => {
      mockDatabase.authToken.findUnique.mockResolvedValue({
        ...validRecord(AuthTokenType.PASSWORD_RESET),
        expiresAt: new Date(Date.now() - 1000),
      });
      await expect(service.resetPassword("t", "NoweHaslo1!")).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should reset the password and clear any lockout", async () => {
      mockDatabase.authToken.findUnique.mockResolvedValue(
        validRecord(AuthTokenType.PASSWORD_RESET),
      );
      (hash as jest.Mock).mockResolvedValue("new-hash");
      await service.resetPassword("t", "NoweHaslo1!");
      expect(mockDatabase.user.update).toHaveBeenCalledWith({
        where: { email: "test@imejl.pl" },
        data: {
          password: "new-hash",
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
        },
      });
    });

    it("should not reveal whether an account exists on password reset request", async () => {
      mockUserService.findOne.mockRejectedValue(new Error("not found"));
      await expect(
        service.requestPasswordReset("ghost@imejl.pl"),
      ).resolves.toBeUndefined();
      expect(mockEmailQueue.addAuthEmailJob).not.toHaveBeenCalled();
    });

    it("should queue a reset email for an existing account", async () => {
      mockUserService.findOne.mockResolvedValue(userWithPassword);
      mockDatabase.authToken.create.mockResolvedValue({});
      await service.requestPasswordReset("test@imejl.pl");
      expect(mockEmailQueue.addAuthEmailJob).toHaveBeenCalledWith(
        expect.objectContaining({ to: "test@imejl.pl" }),
      );
    });
  });
});
