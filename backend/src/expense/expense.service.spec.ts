import { ExpenseCategory, Role } from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";

import { ForbiddenException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { OwnershipService } from "../auth/ownership.service";
import { CurrencyExpenseService } from "../currency/currency-expense.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import { NotificationsService } from "../notifications/notifications.service";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import type { CreateExpenseDto } from "./dto/create-expense.dto";
import type { UpdateExpenseDto } from "./dto/update-expense.dto";
import { ExpenseService } from "./expense.service";

const mockDatabaseService = {
  expense: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  trip: { findUnique: jest.fn() },
  participant: { findUnique: jest.fn() },
};

const mockCurrencyExpenseService: Partial<CurrencyExpenseService> = {
  getExchangeRateInfo: jest.fn(),
  convertExpenseAmountToPLN: jest.fn(),
};

const mockOwnershipService = {
  assertTripMember: jest.fn(),
  assertTripOwner: jest.fn(),
  assertTripOpen: jest.fn(),
  assertCanModifyRecord: jest.fn(),
  assertParticipantsAccessible: jest.fn(),
  assertExpensesAccessible: jest.fn(),
};

const mockEmailQueue = { addAuthEmailJob: jest.fn() };
const mockNotifications = { shouldNotify: jest.fn() };

const adminUser: UserMetadata = {
  email: "admin@imejl.pl",
  username: "admin",
  role: Role.ADMIN,
  note: null,
  updatedAt: new Date(),
  createdAt: new Date(),
  isArchived: false,
};

const baseExpense = {
  id: 1,
  title: "Spektakl w teatrze",
  category: ExpenseCategory.ENTERTAINMENT,
  currency: "PLN",
  amount: new Decimal(1200),
  budgetLeft: new Decimal(800),
  createdAt: new Date(),
  updatedAt: new Date(),
  isArchived: false,
  recipientName: null,
  recipientIban: null,
  quantity: null,
  note: null,
  participantId: null,
  tripId: null,
  activityId: null,
};

describe("ExpenseService", () => {
  let service: ExpenseService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExpenseService,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
        {
          provide: CurrencyExpenseService,
          useValue: mockCurrencyExpenseService,
        },
        {
          provide: OwnershipService,
          useValue: mockOwnershipService,
        },
        {
          provide: EmailQueueService,
          useValue: mockEmailQueue,
        },
        {
          provide: NotificationsService,
          useValue: mockNotifications,
        },
      ],
    }).compile();

    service = module.get<ExpenseService>(ExpenseService);
    (
      mockCurrencyExpenseService.getExchangeRateInfo as jest.Mock
    ).mockResolvedValue({
      rate: 4.5,
      lastUpdated: new Date(),
    });
    (
      mockCurrencyExpenseService.convertExpenseAmountToPLN as jest.Mock
    ).mockResolvedValue(5400);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("create", () => {
    it("should create an expense", async () => {
      const createExpenseDto: CreateExpenseDto = {
        title: "Spektakl w teatrze",
        category: ExpenseCategory.ENTERTAINMENT,
        recipientName: "Teatr Polski, Wrocław",
        recipientIban: "161234567891234678913456",
        quantity: 7,
        currency: "PLN",
        amount: new Decimal(1200),
        budgetLeft: new Decimal(800),
        note: "Najlepiej oceniany spektakl",
        participantId: 1,
        tripId: 1,
      };
      mockDatabaseService.expense.create.mockResolvedValue({
        ...baseExpense,
        title: createExpenseDto.title,
      });
      const result = await service.create(createExpenseDto, adminUser);
      expect(mockDatabaseService.expense.create).toHaveBeenCalled();
      expect(result).toHaveProperty("id", 1);
      expect(result).toHaveProperty("title", createExpenseDto.title);
      expect(result).toHaveProperty("amount", 1200);
    });

    it("notifies other participants about a new expense", async () => {
      const dto: CreateExpenseDto = {
        title: "Taxi",
        category: ExpenseCategory.TRANSPORT,
        currency: "PLN",
        amount: new Decimal(100),
        participantId: 1,
        tripId: 1,
      };
      mockDatabaseService.expense.create.mockResolvedValue({
        ...baseExpense,
        title: "Taxi",
        tripId: 1,
        participantId: 1,
      });
      mockDatabaseService.trip.findUnique.mockResolvedValue({
        title: "Trip",
        participants: [{ user: [{ email: "other@example.com" }] }],
      });
      mockDatabaseService.participant.findUnique.mockResolvedValue({
        user: [{ email: "payer@example.com" }],
      });
      mockNotifications.shouldNotify.mockResolvedValue(true);

      await service.create(dto, adminUser);

      expect(mockEmailQueue.addAuthEmailJob).toHaveBeenCalledWith(
        expect.objectContaining({ to: "other@example.com" }),
      );
    });

    it("does not email participants who opted out", async () => {
      const dto: CreateExpenseDto = {
        title: "Taxi",
        category: ExpenseCategory.TRANSPORT,
        currency: "PLN",
        amount: new Decimal(100),
        tripId: 1,
      };
      mockDatabaseService.expense.create.mockResolvedValue({
        ...baseExpense,
        tripId: 1,
        participantId: null,
      });
      mockDatabaseService.trip.findUnique.mockResolvedValue({
        title: "Trip",
        participants: [{ user: [{ email: "other@example.com" }] }],
      });
      mockNotifications.shouldNotify.mockResolvedValue(false);

      await service.create(dto, adminUser);

      expect(mockEmailQueue.addAuthEmailJob).not.toHaveBeenCalled();
    });
  });

  describe("findAll", () => {
    it("should return an array of expenses", async () => {
      mockDatabaseService.expense.findMany.mockResolvedValue([baseExpense]);
      const result = await service.findAll(undefined, adminUser);
      expect(mockDatabaseService.expense.findMany).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0]).toHaveProperty("id", 1);
      expect(result[0]).toHaveProperty("exchangeRate", 4.5);
    });
  });

  describe("findOne", () => {
    it("should return an expense by id", async () => {
      mockDatabaseService.expense.findUnique.mockResolvedValue(baseExpense);
      const result = await service.findOne(1, adminUser);
      expect(mockDatabaseService.expense.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toHaveProperty("id", 1);
      expect(result).toHaveProperty("exchangeRate", 4.5);
    });

    it("should throw NotFoundException if expense not found", async () => {
      mockDatabaseService.expense.findUnique.mockResolvedValue(null);
      await expect(service.findOne(999, adminUser)).rejects.toThrow(
        "Expense with id 999 not found",
      );
    });
  });

  describe("update", () => {
    it("should update an expense", async () => {
      const updateExpenseDto: UpdateExpenseDto = {
        title: "Zaktualizowany spektakl w teatrze",
        amount: new Decimal(1600),
      };
      mockDatabaseService.expense.findUnique.mockResolvedValue(baseExpense);
      mockDatabaseService.expense.update.mockResolvedValue({
        ...baseExpense,
        title: "Zaktualizowany spektakl w teatrze",
        amount: new Decimal(1600),
      });
      const result = await service.update(1, adminUser, updateExpenseDto);
      expect(mockDatabaseService.expense.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({
          title: updateExpenseDto.title,
          amount: new Decimal(1600),
          exchangeRate: expect.anything(),
          amountPLN: expect.anything(),
        }),
      });
      expect(result).toHaveProperty("id", 1);
      expect(result).toHaveProperty(
        "title",
        "Zaktualizowany spektakl w teatrze",
      );
    });

    it("should reject moving an expense to another trip", async () => {
      const regularUser: UserMetadata = {
        ...adminUser,
        email: "user@imejl.pl",
        role: Role.USER,
      };
      mockDatabaseService.expense.findUnique.mockResolvedValue({
        ...baseExpense,
        tripId: 1,
      });
      await expect(
        service.update(1, regularUser, { tripId: 2 } as UpdateExpenseDto),
      ).rejects.toThrow(ForbiddenException);
      expect(mockDatabaseService.expense.update).not.toHaveBeenCalled();
    });
  });

  describe("remove", () => {
    it("should delete an expense", async () => {
      mockDatabaseService.expense.findUnique.mockResolvedValue(baseExpense);
      mockDatabaseService.expense.delete.mockResolvedValue(baseExpense);
      const result = await service.remove(1, adminUser);
      expect(mockDatabaseService.expense.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toHaveProperty("id", 1);
      expect(result).toHaveProperty("title", "Spektakl w teatrze");
    });
  });
});
