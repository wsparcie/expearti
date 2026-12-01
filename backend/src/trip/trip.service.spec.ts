import { Role, TripCategory } from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";

import { NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import type { CreateTripDto } from "./dto/create-trip.dto";
import type { UpdateTripDto } from "./dto/update-trip.dto";
import { TripService } from "./trip.service";

const mockDatabaseService = {
  trip: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  user: { findUnique: jest.fn() },
  participant: { create: jest.fn() },
};

const mockOwnershipService = {
  assertTripMember: jest.fn(),
  assertTripOwner: jest.fn(),
  assertParticipantsAccessible: jest.fn(),
  assertExpensesAccessible: jest.fn(),
};

const adminUser: UserMetadata = {
  email: "admin@imejl.pl",
  username: "admin",
  role: Role.ADMIN,
  note: null,
  updatedAt: new Date(),
  createdAt: new Date(),
  isArchived: false,
};

describe("TripService", () => {
  let service: TripService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TripService,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
        {
          provide: OwnershipService,
          useValue: mockOwnershipService,
        },
      ],
    }).compile();

    service = module.get<TripService>(TripService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("create", () => {
    it("adds the creator as an organizer participant", async () => {
      const regular: UserMetadata = {
        ...adminUser,
        email: "u@imejl.pl",
        role: Role.USER,
      };
      mockDatabaseService.user.findUnique.mockResolvedValue({
        participantId: null,
        username: "u",
      });
      mockDatabaseService.participant.create.mockResolvedValue({ id: 42 });
      mockDatabaseService.trip.create.mockResolvedValue({ id: 1 });
      await service.create(
        {
          title: "T",
          category: TripCategory.LEISURE,
          destination: "D",
          budget: 1,
        } as CreateTripDto,
        regular,
      );
      expect(mockDatabaseService.participant.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: "ORGANIZER" }),
        }),
      );
      expect(mockDatabaseService.trip.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            participants: { connect: [{ id: 42 }] },
          }),
        }),
      );
    });

    it("should create a trip", async () => {
      const createTripDto: CreateTripDto = {
        title: "Wakacje letnie",
        category: TripCategory.LEISURE,
        destination: "Szczecin",
        budget: 2000,
        startDate: "2025-07-01",
        endDate: "2025-07-07",
        accommodation: "Ośrodek nad morzem",
        travelTime: new Decimal(2.5),
        travelDistance: new Decimal(500),
        note: "Wycieczka całą rodziną",
        participantsIds: [1, 2],
        expensesIds: [1],
      };
      const expectedTrip = {
        id: 1,
        title: createTripDto.title,
        category: createTripDto.category,
      };
      mockDatabaseService.trip.create.mockResolvedValue(expectedTrip);
      const result = await service.create(createTripDto, adminUser);
      expect(
        mockOwnershipService.assertParticipantsAccessible,
      ).toHaveBeenCalledWith(adminUser, [1, 2]);
      expect(mockDatabaseService.trip.create).toHaveBeenCalled();
      expect(result).toEqual(expectedTrip);
    });
  });

  describe("findAll", () => {
    it("should return an array of trips", async () => {
      const expectedTrips = [
        {
          id: 1,
          title: "Wakacje letnie",
          category: TripCategory.LEISURE,
        },
      ];
      mockDatabaseService.trip.findMany.mockResolvedValue(expectedTrips);
      const result = await service.findAll(undefined, adminUser);
      expect(mockDatabaseService.trip.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: undefined,
        skip: undefined,
        take: undefined,
        include: undefined,
      });
      expect(result).toEqual(expectedTrips);
    });
  });

  describe("findOne", () => {
    it("should return a trip by id", async () => {
      const expectedTrip = {
        id: 1,
        title: "Wakacje letnie",
        category: TripCategory.LEISURE,
      };
      mockDatabaseService.trip.findUnique.mockResolvedValue(expectedTrip);
      const result = await service.findOne(1, adminUser);
      expect(mockDatabaseService.trip.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        include: undefined,
      });
      expect(result).toEqual(expectedTrip);
    });
    it("should throw NotFoundException if trip not found", async () => {
      mockDatabaseService.trip.findUnique.mockResolvedValue(null);
      await expect(service.findOne(999, adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("update", () => {
    it("should update a trip", async () => {
      const updateTripDto: UpdateTripDto = {
        title: "Zaktualizowane wakacje letnie",
        destination: "Ośrodek w górach",
      };
      const expectedTrip = {
        id: 1,
        title: "Zaktualizowane wakacje letnie",
        category: TripCategory.LEISURE,
      };
      mockDatabaseService.trip.findUnique.mockResolvedValue({ id: 1 });
      mockDatabaseService.trip.update.mockResolvedValue(expectedTrip);
      const result = await service.update(1, adminUser, updateTripDto);
      expect(mockDatabaseService.trip.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          title: updateTripDto.title,
          destination: updateTripDto.destination,
        },
      });
      expect(result).toEqual(expectedTrip);
    });
  });

  describe("remove", () => {
    it("should delete a trip", async () => {
      const expectedTrip = {
        id: 1,
        title: "Wakacje letnie",
        category: TripCategory.LEISURE,
      };
      mockDatabaseService.trip.findUnique.mockResolvedValue({ id: 1 });
      mockDatabaseService.trip.delete.mockResolvedValue(expectedTrip);
      const result = await service.remove(1, adminUser);
      expect(mockDatabaseService.trip.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toEqual(expectedTrip);
    });
  });
});
