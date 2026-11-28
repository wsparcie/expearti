import { Role } from "@prisma/client";
import { compare } from "bcrypt";

import { UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { UserMetadata } from "../user/dto/user-metadata.dto";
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
};

describe("AuthService", () => {
  let service: AuthService;
  let jwtService: JwtService;

  const mockJwtService = {
    signAsync: jest.fn(),
    verifyAsync: jest.fn(),
  };

  const mockUserService = {
    findOne: jest.fn(),
    findOneMetadata: jest.fn(),
    create: jest.fn(),
    recordSuccessfulLogin: jest.fn(),
    setFailedLoginAttempts: jest.fn(),
    lockAccount: jest.fn(),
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
      });
      mockUserService.findOneMetadata.mockResolvedValue(userMetadata);

      const result = await service.validateToken("valid-access-token");

      expect(result).toEqual(userMetadata);
      expect(jwtService.verifyAsync).toHaveBeenCalledWith("valid-access-token");
    });

    it("should reject a refresh token", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "refresh",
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
    it("should issue a new token pair for a valid refresh token", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        email: "test@imejl.pl",
        role: Role.USER,
        type: "refresh",
      });
      mockUserService.findOneMetadata.mockResolvedValue(userMetadata);
      mockJwtService.signAsync
        .mockResolvedValueOnce("new-access-token")
        .mockResolvedValueOnce("new-refresh-token");

      const result = await service.refresh("valid-refresh-token");

      expect(result).toEqual({
        token: "new-access-token",
        refreshToken: "new-refresh-token",
      });
    });
  });
});
