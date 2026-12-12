import { Role } from "@prisma/client";

import { Reflector } from "@nestjs/core";
import type { TestingModule } from "@nestjs/testing";
import { Test } from "@nestjs/testing";

import { AuthGuard } from "../auth/auth.guard";
import { RoleGuard } from "../auth/roles/role.guard";
import type { UpdateUserDto } from "./dto/update-user.dto";
import { UserController } from "./user.controller";
import { UserService } from "./user.service";

const mockUserService = {
  findAll: jest.fn(),
  findOne: jest.fn(),
  findOneMetadata: jest.fn(),
  update: jest.fn(),
  archive: jest.fn(),
  dearchive: jest.fn(),
  remove: jest.fn(),
};

const mockAuthGuard = {
  canActivate: jest.fn(() => true),
};

const mockRoleGuard = {
  canActivate: jest.fn(() => true),
};

describe("UserController", () => {
  let controller: UserController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue(mockAuthGuard)
      .overrideGuard(RoleGuard)
      .useValue(mockRoleGuard)
      .compile();
    controller = module.get<UserController>(UserController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });

  describe("findAll", () => {
    it("should call service findAll method", async () => {
      const mockResult = [{ email: "test@example.com", username: "test" }];
      mockUserService.findAll.mockResolvedValue(mockResult);
      const result = await controller.findAll();
      expect(mockUserService.findAll).toHaveBeenCalledWith();
      expect(result).toBe(mockResult);
    });
  });

  describe("findOne", () => {
    const self = {
      user: { email: "test@example.com", role: Role.USER },
    } as never;
    it("returns the user's own metadata", async () => {
      const mockResult = { email: "test@example.com", username: "test" };
      mockUserService.findOneMetadata.mockResolvedValue(mockResult);
      const result = await controller.findOne("test@example.com", self);
      expect(result).toBe(mockResult);
    });
    it("hides other users from non-admins with a 404", async () => {
      await expect(
        controller.findOne("other@example.com", self),
      ).rejects.toThrow("User not found");
      expect(mockUserService.findOneMetadata).not.toHaveBeenCalled();
    });
    it("returns the same 404 for unknown users when admin", async () => {
      mockUserService.findOneMetadata.mockRejectedValue(new Error("x"));
      const admin = {
        user: { email: "a@example.com", role: Role.ADMIN },
      } as never;
      await expect(
        controller.findOne("nope@example.com", admin),
      ).rejects.toThrow("User not found");
    });
  });

  describe("findMe", () => {
    it("should call service findOneMetadata with the current user email", async () => {
      const request = {
        user: {
          email: "me@example.com",
          username: null,
          role: Role.USER,
          note: null,
          updatedAt: new Date(),
          createdAt: new Date(),
          isArchived: false,
        },
      };
      const mockResult = { email: "me@example.com", username: "me" };
      mockUserService.findOneMetadata.mockResolvedValue(mockResult);
      const result = await controller.findMe(request);
      expect(mockUserService.findOneMetadata).toHaveBeenCalledWith(
        "me@example.com",
      );
      expect(result).toBe(mockResult);
    });
  });

  describe("update", () => {
    it("should call service update method", async () => {
      const updateUserDto: UpdateUserDto = {
        username: "zaktualizowany_uzytkownik",
        note: "Zaktualizowana notatka",
        isArchived: false,
      };
      const request = {
        user: {
          email: "uzytkownik@imejl.pl",
          role: Role.USER,
        },
      };
      const mockResult = {
        email: "uzytkownik@imejl.pl",
        username: "zaktualizowany_uzytkownik",
      };
      mockUserService.update.mockResolvedValue(mockResult);
      const result = await controller.update(
        "uzytkownik@imejl.pl",
        updateUserDto,
        request,
      );
      expect(mockUserService.update).toHaveBeenCalledWith(
        "uzytkownik@imejl.pl",
        updateUserDto,
        request.user,
      );
      expect(result).toBe(mockResult);
    });
  });

  describe("remove", () => {
    it("should call service remove method", async () => {
      mockUserService.remove.mockResolvedValue(null);
      const request = {
        user: {
          email: "admin@example.com",
          role: Role.ADMIN,
          username: null,
          note: null,
          updatedAt: new Date(),
          createdAt: new Date(),
          isArchived: false,
        },
      };
      await controller.remove("uzytkownik@imejl.pl", request);
      expect(mockUserService.remove).toHaveBeenCalledWith(
        "uzytkownik@imejl.pl",
        request.user,
      );
    });
  });

  describe("archive", () => {
    it("should call service archive method", async () => {
      const mockResult = { email: "test@example.com", isArchived: true };
      mockUserService.archive.mockResolvedValue(mockResult);
      const request = {
        user: {
          email: "admin@example.com",
          role: Role.ADMIN,
          username: null,
          note: null,
          updatedAt: new Date(),
          createdAt: new Date(),
          isArchived: false,
        },
      };
      const result = await controller.archive("test@example.com", request);
      expect(mockUserService.archive).toHaveBeenCalledWith(
        "test@example.com",
        request.user,
      );
      expect(result).toBe(mockResult);
    });
  });

  describe("dearchive", () => {
    it("should call service dearchive method", async () => {
      const mockResult = { email: "test@example.com", isArchived: false };
      mockUserService.dearchive.mockResolvedValue(mockResult);
      const request = {
        user: {
          email: "admin@example.com",
          role: Role.ADMIN,
          username: null,
          note: null,
          updatedAt: new Date(),
          createdAt: new Date(),
          isArchived: false,
        },
      };
      const result = await controller.dearchive("test@example.com", request);
      expect(mockUserService.dearchive).toHaveBeenCalledWith(
        "test@example.com",
        request.user,
      );
      expect(result).toBe(mockResult);
    });
  });
});
