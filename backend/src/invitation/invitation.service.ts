import { createHash, randomBytes } from "node:crypto";

import {
  InvitationStatus,
  ParticipantRole,
  ParticipantSex,
} from "@prisma/client";

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import { NotificationsService } from "../notifications/notifications.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateInvitationDto } from "./dto/create-invitation.dto";

const DEFAULT_EXPIRES_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class InvitationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly ownership: OwnershipService,
    private readonly emailQueue: EmailQueueService,
    private readonly notifications: NotificationsService,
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
        email: dto.email?.toLowerCase() ?? null,
        role: dto.role ?? ParticipantRole.PARTICIPANT,
        invitedBy: user.email,
        expiresAt: new Date(Date.now() + expiresInDays * DAY_MS),
      },
    });

    const link = `${this.appUrl()}/invitations/${token}`;
    if (
      dto.email !== undefined &&
      (await this.notifications.shouldNotify(dto.email, "invitations"))
    ) {
      await this.emailQueue.addAuthEmailJob({
        to: dto.email,
        subject: `Invitation to "${trip.title}"`,
        text: `You have been invited to the trip "${trip.title}".\n\nAccept the invitation here:\n${link}\n\nThe link expires in ${expiresInDays.toString()} days.`,
      });
    }

    return {
      id: invitation.id,
      token,
      link,
      email: invitation.email,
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
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  }

  async accept(token: string, user: UserMetadata): Promise<{ tripId: number }> {
    const invitation = await this.findPending(token);
    this.assertInvitedEmail(invitation.email, user.email);

    let participant = await this.database.participant.findUnique({
      where: { email: user.email },
    });
    if (participant === null) {
      const localPart = (user.email.split("@")[0] ?? "Guest").slice(0, 100);
      participant = await this.database.participant.create({
        data: {
          name: localPart,
          surname: "",
          email: user.email,
          role: invitation.role,
          sex: ParticipantSex.OTHER,
          isAdult: true,
        },
      });
    }

    await this.database.trip.update({
      where: { id: invitation.tripId },
      data: { participants: { connect: { id: participant.id } } },
    });
    await this.database.tripInvitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
    });

    return { tripId: invitation.tripId };
  }

  async decline(token: string, user: UserMetadata): Promise<void> {
    const invitation = await this.findPending(token);
    this.assertInvitedEmail(invitation.email, user.email);
    await this.database.tripInvitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.DECLINED },
    });
  }

  async list(tripId: number, user: UserMetadata) {
    await this.ownership.assertTripOwner(user, tripId);
    return this.database.tripInvitation.findMany({
      where: { tripId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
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

  private assertInvitedEmail(email: string | null, userEmail: string): void {
    if (
      email !== null &&
      email.toLowerCase() !== userEmail.toLowerCase()
    ) {
      throw new ForbiddenException(
        "This invitation is for a different email address",
      );
    }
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
