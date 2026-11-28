import {
  InvitationStatus,
  ParticipantRole,
  Role,
} from "@prisma/client";

import {
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import { NotificationsService } from "../notifications/notifications.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { InvitationService } from "./invitation.service";

const mockDatabase = {
  trip: { findUnique: jest.fn(), update: jest.fn() },
  tripInvitation: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
  },
  participant: { findUnique: jest.fn(), create: jest.fn() },
};
const mockOwnership = {
  assertTripOwner: jest.fn(),
  assertTripMember: jest.fn(),
};
const mockEmailQueue = { addAuthEmailJob: jest.fn() };
const mockNotifications = { shouldNotify: jest.fn().mockResolvedValue(true) };

const user: UserMetadata = {
  email: "me@example.com",
  username: "me",
  role: Role.USER,
  note: null,
  updatedAt: new Date(),
  createdAt: new Date(),
  isArchived: false,
};

const pendingInvitation = (overrides: Record<string, unknown> = {}) => ({
  id: "inv1",
  tokenHash: "hash",
  email: null,
  role: ParticipantRole.PARTICIPANT,
  status: InvitationStatus.PENDING,
  invitedBy: "owner@example.com",
  expiresAt: new Date(Date.now() + 60_000),
  acceptedAt: null,
  createdAt: new Date(),
  tripId: 1,
  ...overrides,
});

describe("InvitationService", () => {
  let service: InvitationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvitationService,
        { provide: DatabaseService, useValue: mockDatabase },
        { provide: OwnershipService, useValue: mockOwnership },
        { provide: EmailQueueService, useValue: mockEmailQueue },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();

    service = module.get<InvitationService>(InvitationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("creates an invitation and emails the invitee", async () => {
    mockDatabase.trip.findUnique.mockResolvedValue({ id: 1, title: "Trip" });
    mockDatabase.tripInvitation.create.mockResolvedValue(
      pendingInvitation({ email: "invitee@example.com" }),
    );

    const result = await service.create(1, user, {
      email: "invitee@example.com",
    });

    expect(mockOwnership.assertTripOwner).toHaveBeenCalledWith(user, 1);
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(mockEmailQueue.addAuthEmailJob).toHaveBeenCalledWith(
      expect.objectContaining({ to: "invitee@example.com" }),
    );
  });

  it("skips the invite email when the recipient opted out", async () => {
    mockDatabase.trip.findUnique.mockResolvedValue({ id: 1, title: "Trip" });
    mockDatabase.tripInvitation.create.mockResolvedValue(
      pendingInvitation({ email: "invitee@example.com" }),
    );
    mockNotifications.shouldNotify.mockResolvedValueOnce(false);

    await service.create(1, user, { email: "invitee@example.com" });

    expect(mockEmailQueue.addAuthEmailJob).not.toHaveBeenCalled();
  });

  it("rejects accepting an invitation addressed to another email", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation({ email: "other@example.com" }),
    );
    await expect(service.accept("token", user)).rejects.toThrow(
      ForbiddenException,
    );
    expect(mockDatabase.trip.update).not.toHaveBeenCalled();
  });

  it("accepts a link invitation and links the participant to the trip", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation(),
    );
    mockDatabase.participant.findUnique.mockResolvedValue(null);
    mockDatabase.participant.create.mockResolvedValue({ id: 5 });
    mockDatabase.trip.update.mockResolvedValue({ id: 1 });
    mockDatabase.tripInvitation.update.mockResolvedValue({});

    const result = await service.accept("token", user);

    expect(result).toEqual({ tripId: 1 });
    expect(mockDatabase.participant.create).toHaveBeenCalled();
    expect(mockDatabase.trip.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { participants: { connect: { id: 5 } } },
    });
    expect(mockDatabase.tripInvitation.update).toHaveBeenCalledWith({
      where: { id: "inv1" },
      data: {
        status: InvitationStatus.ACCEPTED,
        acceptedAt: expect.any(Date),
      },
    });
  });

  it("rejects an unknown or used token", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(null);
    await expect(service.preview("bad")).rejects.toThrow(BadRequestException);
  });

  it("rejects an expired invitation", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation({ expiresAt: new Date(Date.now() - 1000) }),
    );
    await expect(service.preview("old")).rejects.toThrow(BadRequestException);
  });
});
