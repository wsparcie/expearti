import {
  InvitationStatus,
  ParticipantRole,
  Role,
} from "@prisma/client";

import {
  BadRequestException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TestingModule } from "@nestjs/testing";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import { InvitationService } from "./invitation.service";

const mockDatabase = {
  trip: { findUnique: jest.fn(), update: jest.fn() },
  tripInvitation: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  participant: { create: jest.fn() },
  user: { findUnique: jest.fn(), update: jest.fn() },
};
const mockOwnership = {
  assertTripOwner: jest.fn(),
  assertTripMember: jest.fn(),
};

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
      ],
    }).compile();

    service = module.get<InvitationService>(InvitationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("creates an invitation link without storing any email address", async () => {
    mockDatabase.trip.findUnique.mockResolvedValue({ id: 1, title: "Trip" });
    mockDatabase.tripInvitation.create.mockResolvedValue(pendingInvitation());

    const result = await service.create(1, user, {});

    expect(mockOwnership.assertTripOwner).toHaveBeenCalledWith(user, 1);
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(result.link).toContain(result.token);
    const data = mockDatabase.tripInvitation.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty("email");
  });

  it("accepts a link invitation and links the participant to the trip", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation(),
    );
    mockDatabase.user.findUnique.mockResolvedValue({
      participantId: null,
      username: "me",
    });
    mockDatabase.user.update.mockResolvedValue({});
    mockDatabase.participant.create.mockResolvedValue({ id: 5 });
    mockDatabase.trip.update.mockResolvedValue({ id: 1 });
    mockDatabase.tripInvitation.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.accept("token", user);

    expect(result).toEqual({ tripId: 1 });
    expect(mockDatabase.participant.create).toHaveBeenCalled();
    expect(mockDatabase.trip.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { participants: { connect: { id: 5 } } },
    });
    expect(mockDatabase.tripInvitation.updateMany).toHaveBeenCalledWith({
      where: { id: "inv1", status: InvitationStatus.PENDING },
      data: {
        status: InvitationStatus.ACCEPTED,
        acceptedAt: expect.any(Date),
      },
    });
  });

  it("rejects accept when a concurrent request already consumed the invitation", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation(),
    );
    mockDatabase.tripInvitation.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.accept("token", user)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockDatabase.trip.update).not.toHaveBeenCalled();
    expect(mockDatabase.participant.create).not.toHaveBeenCalled();
  });

  it("declines an invitation with a conditional update", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation(),
    );
    mockDatabase.tripInvitation.updateMany.mockResolvedValue({ count: 1 });

    await service.decline("token");

    expect(mockDatabase.tripInvitation.updateMany).toHaveBeenCalledWith({
      where: { id: "inv1", status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.DECLINED },
    });
  });

  it("rejects decline when a concurrent request already consumed the invitation", async () => {
    mockDatabase.tripInvitation.findUnique.mockResolvedValue(
      pendingInvitation(),
    );
    mockDatabase.tripInvitation.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.decline("token")).rejects.toThrow(
      BadRequestException,
    );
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
