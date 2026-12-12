import { Role } from "@prisma/client";

import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { OwnershipService } from "../auth/ownership.service";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import { CurrencyService } from "../currency/currency.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import { NotificationsService } from "../notifications/notifications.service";
import { SummaryService } from "./summary.service";

const mockDatabase = {
  trip: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};
const mockEmailQueue = { addTripSummaryEmailsJob: jest.fn() };
const mockCurrency = {
  convertToPLN: jest.fn(),
  getExchangeRate: jest.fn(),
};
const mockOwnership = {
  assertTripMember: jest.fn(),
  assertTripOwner: jest.fn(),
};
const mockNotifications = {
  shouldNotify: jest.fn().mockResolvedValue(true),
  buildUnsubscribeUrl: jest
    .fn()
    .mockResolvedValue("http://example.test/unsubscribe"),
};

const user: UserMetadata = {
  email: "a@example.com",
  username: null,
  role: Role.USER,
  note: null,
  updatedAt: new Date(),
  createdAt: new Date(),
  isArchived: false,
};

const trip = {
  id: 1,
  title: "Wycieczka",
  destination: "Gdańsk",
  startDate: null,
  endDate: null,
  participants: [
    { id: 1, name: "Ala", user: [{ email: "a@example.com" }] },
    { id: 2, name: "Bob", user: [{ email: "b@example.com" }] },
  ],
  expenses: [
    { id: 1, amount: 100, amountPLN: 300, currency: "EUR", participantId: 1 },
    { id: 2, amount: 50, amountPLN: 50, currency: "PLN", participantId: 2 },
  ],
};

describe("SummaryService", () => {
  let service: SummaryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SummaryService,
        { provide: DatabaseService, useValue: mockDatabase },
        { provide: EmailQueueService, useValue: mockEmailQueue },
        { provide: CurrencyService, useValue: mockCurrency },
        { provide: OwnershipService, useValue: mockOwnership },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();

    service = module.get<SummaryService>(SummaryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("uses the stored rate and computes a minimal settlement", async () => {
    mockDatabase.trip.findUnique.mockResolvedValue(trip);

    const result = await service.calculateSummary(1, user);

    expect(result.totalExpenses).toBe(350);
    expect(mockCurrency.convertToPLN).not.toHaveBeenCalled();
    const ala = result.participantExpenses.find((p) => p.participantId === 1);
    const bob = result.participantExpenses.find((p) => p.participantId === 2);
    expect(ala?.totalSpent).toBe(300);
    expect(bob?.totalSpent).toBe(50);
    expect(result.paymentSummary).toEqual([
      { from: "Bob", to: "Ala", amount: 125 },
    ]);
    expect(mockOwnership.assertTripMember).toHaveBeenCalledWith(user, 1);
  });

  it("falls back to a live conversion for legacy expenses without a stored rate", async () => {
    mockCurrency.convertToPLN.mockResolvedValue(200);
    mockDatabase.trip.findUnique.mockResolvedValue({
      ...trip,
      participants: [trip.participants[0]],
      expenses: [
        { id: 3, amount: 80, amountPLN: null, currency: "EUR", participantId: 1 },
      ],
    });

    const result = await service.calculateSummary(1, user);

    expect(mockCurrency.convertToPLN).toHaveBeenCalledWith(80, "EUR");
    expect(result.totalExpenses).toBe(200);
    expect(result.paymentSummary).toEqual([]);
  });

  it("keeps the settlement conserving when an expense belongs to a removed participant", async () => {
    // Participant 2 (the payer of the 50 PLN expense) is no longer on the
    // roster. The settlement must not book that expense into totalExpenses while
    // crediting it to nobody: totalExpenses has to equal the sum of the
    // remaining participants' totalSpent.
    mockDatabase.trip.findUnique.mockResolvedValue({
      ...trip,
      participants: [trip.participants[0]],
      expenses: [
        { id: 1, amount: 100, amountPLN: 300, currency: "EUR", participantId: 1 },
        { id: 2, amount: 50, amountPLN: 50, currency: "PLN", participantId: 2 },
      ],
    });

    const result = await service.calculateSummary(1, user);

    const attributed = result.participantExpenses.reduce(
      (sum, participant) => sum + participant.totalSpent,
      0,
    );
    expect(result.totalExpenses).toBe(300);
    expect(result.totalExpenses).toBe(attributed);
    expect(result.expensesByCurrency).toEqual({ EUR: 100 });
    expect(result.paymentSummary).toEqual([]);
  });
});
