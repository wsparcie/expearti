import { ParticipantRole, Role } from "@prisma/client";

import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import type { CreateParticipantDto } from "./dto/create-participant.dto";
import type { UpdateParticipantDto } from "./dto/update-participant.dto";
import { ParticipantService } from "./participant.service";

const mockDatabaseService = {
  participant: {
    create: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
};

const mockOwnershipService = {
  assertTripOwner: jest.fn(),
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

const regularUser: UserMetadata = {
  ...adminUser,
  email: "user@imejl.pl",
  role: Role.USER,
};

describe("ParticipantService", () => {
  let service: ParticipantService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParticipantService,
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

    service = module.get<ParticipantService>(ParticipantService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("create", () => {
    it("should create a participant owned by the caller", async () => {
      const createParticipantDto: CreateParticipantDto = {
        name: "Adam",
        role: ParticipantRole.PARTICIPANT,
        note: "uczestnik",
        tripsIds: [1],
        expensesIds: [1],
      };
      const expectedParticipant = {
        id: 1,
        name: createParticipantDto.name,
      };
      mockDatabaseService.participant.create.mockResolvedValue(
        expectedParticipant,
      );
      const result = await service.create(createParticipantDto, adminUser);
      expect(mockOwnershipService.assertTripOwner).toHaveBeenCalledWith(
        adminUser,
        1,
      );
      expect(
        mockOwnershipService.assertExpensesAccessible,
      ).toHaveBeenCalledWith(adminUser, [1]);
      expect(mockDatabaseService.participant.create).toHaveBeenCalledWith({
        data: {
          name: "Adam",
          role: ParticipantRole.PARTICIPANT,
          note: "uczestnik",
          createdBy: adminUser.email,
          trips: {
            connect: [{ id: 1 }],
          },
          expenses: {
            connect: [{ id: 1 }],
          },
        },
      });
      expect(result).toEqual(expectedParticipant);
    });

    it("should create a participant without trips and expenses", async () => {
      const createParticipantDto: CreateParticipantDto = {
        name: "Anna",
        role: ParticipantRole.PARTICIPANT,
      };
      const expectedParticipant = {
        id: 2,
        name: createParticipantDto.name,
      };
      mockDatabaseService.participant.create.mockResolvedValue(
        expectedParticipant,
      );
      const result = await service.create(createParticipantDto, regularUser);
      expect(mockOwnershipService.assertTripOwner).not.toHaveBeenCalled();
      expect(mockDatabaseService.participant.create).toHaveBeenCalledWith({
        data: {
          name: "Anna",
          role: ParticipantRole.PARTICIPANT,
          createdBy: regularUser.email,
        },
      });
      expect(result).toEqual(expectedParticipant);
    });
  });

  describe("findAll", () => {
    it("should return all participants for a privileged user", async () => {
      const expectedParticipants = [{ id: 1, name: "Adam" }];
      mockDatabaseService.participant.findMany.mockResolvedValue(
        expectedParticipants,
      );
      const result = await service.findAll(undefined, adminUser);
      expect(mockDatabaseService.participant.findMany).toHaveBeenCalledWith({
        where: { isArchived: false },
        orderBy: undefined,
        skip: undefined,
        take: undefined,
        include: undefined,
      });
      expect(result).toEqual(expectedParticipants);
    });

    it("should scope participants to the caller's trips and creations", async () => {
      mockDatabaseService.participant.findMany.mockResolvedValue([]);
      await service.findAll(undefined, regularUser);
      expect(mockDatabaseService.participant.findMany).toHaveBeenCalledWith({
        where: {
          isArchived: false,
          OR: [
            { user: { some: { email: regularUser.email } } },
            { createdBy: regularUser.email },
            {
              trips: {
                some: {
                  participants: {
                    some: { user: { some: { email: regularUser.email } } },
                  },
                },
              },
            },
          ],
        },
        orderBy: undefined,
        skip: undefined,
        take: undefined,
        include: undefined,
      });
    });
  });

  describe("findOne", () => {
    it("should return a participant by id", async () => {
      const expectedParticipant = { id: 1, name: "Adam" };
      mockDatabaseService.participant.findFirst.mockResolvedValue(
        expectedParticipant,
      );
      const result = await service.findOne(1, adminUser);
      expect(mockDatabaseService.participant.findFirst).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toEqual(expectedParticipant);
    });

    it("should throw NotFoundException when the participant is not visible", async () => {
      mockDatabaseService.participant.findFirst.mockResolvedValue(null);
      await expect(service.findOne(999, regularUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("update", () => {
    it("should update a participant", async () => {
      const updateParticipantDto: UpdateParticipantDto = {
        name: "Zaktualizowany Adam",
        updatedAt: new Date().toISOString(),
        isArchived: false,
      };
      const expectedParticipant = {
        id: 1,
        name: "Zaktualizowany Adam",
      };
      mockDatabaseService.participant.findFirst.mockResolvedValue({
        id: 1,
        trips: [],
        expenses: [],
      });
      mockDatabaseService.participant.update.mockResolvedValue(
        expectedParticipant,
      );
      const result = await service.update(1, updateParticipantDto, adminUser);
      expect(mockDatabaseService.participant.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: "Zaktualizowany Adam",
          updatedAt: updateParticipantDto.updatedAt,
          isArchived: false,
        },
      });
      expect(result).toEqual(expectedParticipant);
    });

    it("should reject a non-privileged user changing a participant's role", async () => {
      mockDatabaseService.participant.findFirst.mockResolvedValue({
        id: 1,
        trips: [],
        expenses: [],
      });
      await expect(
        service.update(1, { role: ParticipantRole.ORGANIZER }, regularUser),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDatabaseService.participant.update).not.toHaveBeenCalled();
    });

    it("should allow a privileged user changing a participant's role", async () => {
      mockDatabaseService.participant.findFirst.mockResolvedValue({
        id: 1,
        trips: [],
        expenses: [],
      });
      mockDatabaseService.participant.update.mockResolvedValue({
        id: 1,
        role: ParticipantRole.ORGANIZER,
      });
      await service.update(1, { role: ParticipantRole.ORGANIZER }, adminUser);
      expect(mockDatabaseService.participant.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({ role: ParticipantRole.ORGANIZER }),
      });
    });

    it("should update a participant with trips and expenses", async () => {
      const updateParticipantDto: UpdateParticipantDto = {
        name: "Zaktualizowany Adam",
        tripsIds: [1, 2],
        expensesIds: [3, 4],
      };
      const expectedParticipant = { id: 1, name: "Zaktualizowany Adam" };
      mockDatabaseService.participant.findFirst.mockResolvedValue({
        id: 1,
        trips: [],
        expenses: [],
      });
      mockDatabaseService.participant.update.mockResolvedValue(
        expectedParticipant,
      );
      const result = await service.update(1, updateParticipantDto, adminUser);
      expect(mockOwnershipService.assertTripOwner).toHaveBeenCalledTimes(2);
      expect(
        mockOwnershipService.assertExpensesAccessible,
      ).toHaveBeenCalledWith(adminUser, [3, 4]);
      expect(mockDatabaseService.participant.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: "Zaktualizowany Adam",
          trips: {
            set: [{ id: 1 }, { id: 2 }],
          },
          expenses: {
            set: [{ id: 3 }, { id: 4 }],
          },
        },
      });
      expect(result).toEqual(expectedParticipant);
    });

    it("should throw NotFoundException for an unauthorised participant", async () => {
      mockDatabaseService.participant.findFirst.mockResolvedValue(null);
      await expect(
        service.update(1, { name: "Nope" }, regularUser),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("remove", () => {
    it("should anonymise and archive a participant", async () => {
      mockDatabaseService.participant.findFirst.mockResolvedValue({ id: 1 });
      mockDatabaseService.participant.update.mockResolvedValue({
        id: 1,
        name: "Deleted",
        isArchived: true,
      });
      const result = await service.remove(1, adminUser);
      expect(mockDatabaseService.participant.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({
          name: "Deleted",
          isArchived: true,
        }),
      });
      expect(result).toHaveProperty("isArchived", true);
    });

    it("should throw NotFoundException when the participant does not exist", async () => {
      mockDatabaseService.participant.findFirst.mockResolvedValue(null);
      await expect(service.remove(999, adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
