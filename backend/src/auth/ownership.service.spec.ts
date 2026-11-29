import { ParticipantRole, Role } from "@prisma/client";

import { ForbiddenException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { OwnershipService } from "./ownership.service";

const mockDatabaseService = {
  trip: {
    findFirst: jest.fn(),
  },
};

const makeUser = (role: Role, email: string): UserMetadata => ({
  email,
  username: null,
  role,
  note: null,
  updatedAt: new Date(),
  createdAt: new Date(),
  isArchived: false,
});

describe("OwnershipService", () => {
  let service: OwnershipService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnershipService,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
      ],
    }).compile();

    service = module.get<OwnershipService>(OwnershipService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("assertTripMember", () => {
    it("should allow an admin", async () => {
      await expect(
        service.assertTripMember(makeUser(Role.ADMIN, "admin@imejl.pl"), 1),
      ).resolves.toBeUndefined();
      expect(mockDatabaseService.trip.findFirst).not.toHaveBeenCalled();
    });

    it("should allow a participant of the trip", async () => {
      mockDatabaseService.trip.findFirst.mockResolvedValue({ id: 1 });
      await expect(
        service.assertTripMember(makeUser(Role.USER, "a@imejl.pl"), 1),
      ).resolves.toBeUndefined();
    });

    it("should reject a user who is not a participant", async () => {
      mockDatabaseService.trip.findFirst.mockResolvedValue(null);
      await expect(
        service.assertTripMember(makeUser(Role.USER, "b@imejl.pl"), 1),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("assertTripOwner", () => {
    it("should allow a trip coordinator", async () => {
      await expect(
        service.assertTripOwner(makeUser(Role.TRIPCOORD, "coord@imejl.pl"), 1),
      ).resolves.toBeUndefined();
    });

    it("should allow the organizer participant", async () => {
      mockDatabaseService.trip.findFirst.mockResolvedValue({
        id: 1,
        participants: [{ email: "owner@imejl.pl", role: ParticipantRole.ORGANIZER }],
      });
      await expect(
        service.assertTripOwner(makeUser(Role.USER, "owner@imejl.pl"), 1),
      ).resolves.toBeUndefined();
    });

    it("should reject a non-organizer participant", async () => {
      mockDatabaseService.trip.findFirst.mockResolvedValue(null);
      await expect(
        service.assertTripOwner(makeUser(Role.USER, "member@imejl.pl"), 1),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
