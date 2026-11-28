import { BadRequestException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { DatabaseService } from "../database/database.service";
import { NotificationsService } from "./notifications.service";

const mockDatabase = {
  user: { findUnique: jest.fn(), update: jest.fn() },
};
const mockJwt = { signAsync: jest.fn(), verifyAsync: jest.fn() };

describe("NotificationsService", () => {
  let service: NotificationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: DatabaseService, useValue: mockDatabase },
        { provide: JwtService, useValue: mockJwt },
      ],
    }).compile();
    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => jest.clearAllMocks());

  it("defaults to notifying unknown emails", async () => {
    mockDatabase.user.findUnique.mockResolvedValue(null);
    await expect(service.shouldNotify("x@example.com", "settlement")).resolves.toBe(
      true,
    );
  });

  it("respects a disabled preference", async () => {
    mockDatabase.user.findUnique.mockResolvedValue({
      notifySettlement: false,
    });
    await expect(service.shouldNotify("x@example.com", "settlement")).resolves.toBe(
      false,
    );
  });

  it("disables the matching preference on unsubscribe", async () => {
    mockJwt.verifyAsync.mockResolvedValue({
      email: "x@example.com",
      type: "settlement",
      purpose: "unsubscribe",
    });
    mockDatabase.user.update.mockResolvedValue({});
    await service.unsubscribe("token");
    expect(mockDatabase.user.update).toHaveBeenCalledWith({
      where: { email: "x@example.com" },
      data: { notifySettlement: false },
    });
  });

  it("rejects an invalid unsubscribe token", async () => {
    mockJwt.verifyAsync.mockRejectedValue(new Error("bad"));
    await expect(service.unsubscribe("bad")).rejects.toThrow(BadRequestException);
  });
});
