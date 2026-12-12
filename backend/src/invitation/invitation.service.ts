import { createHash, randomBytes } from "node:crypto";

import { InvitationStatus, ParticipantRole } from "@prisma/client";

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateInvitationDto } from "./dto/create-invitation.dto";

const DEFAULT_EXPIRES_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class InvitationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly ownership: OwnershipService,
  ) {}

  private hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private appUrl(): string {
    return process.env.APP_URL ?? "http://localhost:5173";
  }

  async create(tripId: number, user: UserMetadata, dto: CreateInvitationDto) {
    await this.ownership.assertTripOwner(user, tripId);
    const trip = await this.database.trip.findUnique({
      where: { id: tripId },
      select: { id: true, title: true },
    });
    if (trip === null) {
      throw new NotFoundException(`Trip with ID ${tripId.toString()} not found`);
    }

    const token = randomBytes(32).toString("hex");
    const expiresInDays = dto.expiresInDays ?? DEFAULT_EXPIRES_DAYS;
    const invitation = await this.database.tripInvitation.create({
      data: {
        tokenHash: this.hash(token),
        tripId,
        role: dto.role ?? ParticipantRole.PARTICIPANT,
        invitedBy: user.email,
        expiresAt: new Date(Date.now() + expiresInDays * DAY_MS),
      },
    });

    const link = `${this.appUrl()}/invitations/${token}`;
    return {
      id: invitation.id,
      token,
      link,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  }

  async preview(token: string) {
    const invitation = await this.findPending(token);
    const trip = await this.database.trip.findUnique({
      where: { id: invitation.tripId },
      select: {
        id: true,
        title: true,
        destination: true,
        startDate: true,
        endDate: true,
      },
    });
    return {
      trip,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  }

  async accept(token: string, user: UserMetadata): Promise<{ tripId: number }> {
    const invitation = await this.findPending(token);

    // Atomically claim the invitation so a concurrent accept/decline (or a
    // double accept) cannot both pass the PENDING check and write their own
    // terminal status - the classic check-then-act race. Only the request whose
    // conditional update actually flips PENDING -> ACCEPTED proceeds; every
    // other concurrent request matches zero rows and is rejected.
    const claimed = await this.database.tripInvitation.updateMany({
      where: { id: invitation.id, status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
    });
    if (claimed.count !== 1) {
      throw new BadRequestException("Invalid or used invitation");
    }

    const account = await this.database.user.findUnique({
      where: { email: user.email },
      select: { participantId: true, username: true },
    });
    let participantId = account?.participantId ?? null;
    if (participantId === null) {
      const created = await this.database.participant.create({
        data: {
          name: (account?.username ?? "Guest").slice(0, 100),
          role: invitation.role,
          createdBy: user.email,
        },
      });
      participantId = created.id;
      await this.database.user.update({
        where: { email: user.email },
        data: { participantId },
      });
    }

    await this.database.trip.update({
      where: { id: invitation.tripId },
      data: { participants: { connect: { id: participantId } } },
    });

    return { tripId: invitation.tripId };
  }

  async decline(token: string): Promise<void> {
    const invitation = await this.findPending(token);
    // Conditional update: only one concurrent accept/decline can transition the
    // invitation out of PENDING. Losing the race is treated as "already used".
    const declined = await this.database.tripInvitation.updateMany({
      where: { id: invitation.id, status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.DECLINED },
    });
    if (declined.count !== 1) {
      throw new BadRequestException("Invalid or used invitation");
    }
  }

  async list(tripId: number, user: UserMetadata) {
    await this.ownership.assertTripOwner(user, tripId);
    return this.database.tripInvitation.findMany({
      where: { tripId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        role: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        createdAt: true,
      },
    });
  }

  async revoke(
    tripId: number,
    invitationId: string,
    user: UserMetadata,
  ): Promise<void> {
    await this.ownership.assertTripOwner(user, tripId);
    const invitation = await this.database.tripInvitation.findFirst({
      where: { id: invitationId, tripId },
    });
    if (invitation === null) {
      throw new NotFoundException("Invitation not found");
    }
    await this.database.tripInvitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.REVOKED },
    });
  }

  private async findPending(token: string) {
    const invitation = await this.database.tripInvitation.findUnique({
      where: { tokenHash: this.hash(token) },
    });
    if (
      invitation === null ||
      invitation.status !== InvitationStatus.PENDING
    ) {
      throw new BadRequestException("Invalid or used invitation");
    }
    if (invitation.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException("Invitation has expired");
    }
    return invitation;
  }
}
