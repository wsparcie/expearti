import { ParticipantRole, Role } from "@prisma/client";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";

@Injectable()
export class OwnershipService {
  constructor(private database: DatabaseService) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  async assertTripMember(user: UserMetadata, tripId: number): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    const trip = await this.database.trip.findFirst({
      where: {
        id: tripId,
        participants: { some: { user: { some: { email: user.email } } } },
      },
      select: { id: true },
    });
    if (trip === null) {
      throw new ForbiddenException("You are not a member of this trip");
    }
  }

  async assertTripOwner(user: UserMetadata, tripId: number): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    const trip = await this.database.trip.findFirst({
      where: {
        id: tripId,
        participants: {
          some: {
            user: { some: { email: user.email } },
            role: ParticipantRole.ORGANIZER,
          },
        },
      },
      select: { id: true },
    });
    if (trip === null) {
      throw new ForbiddenException("Only trip organizers can do this");
    }
  }

  /**
   * Rejects writes against a trip that has already been closed/settled. Closing
   * a trip freezes its settlement; allowing further expense/payment/activity
   * changes would silently change an already-emailed settlement. Admins and
   * trip coordinators may still correct data on closed trips.
   */
  async assertTripOpen(user: UserMetadata, tripId: number): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    const trip = await this.database.trip.findUnique({
      where: { id: tripId },
      select: { isArchived: true },
    });
    if (trip === null) {
      throw new NotFoundException(
        `Trip with ID ${tripId.toString()} not found`,
      );
    }
    if (trip.isArchived) {
      throw new ForbiddenException(
        "This trip is closed and can no longer be modified",
      );
    }
  }

  async assertParticipantsAccessible(
    user: UserMetadata,
    participantIds: number[],
  ): Promise<void> {
    if (this.isPrivileged(user) || participantIds.length === 0) {
      return;
    }
    const uniqueIds = [...new Set(participantIds)];
    const accessible = await this.database.participant.count({
      where: {
        id: { in: uniqueIds },
        OR: [
          { user: { some: { email: user.email } } },
          { createdBy: user.email },
          {
            trips: {
              some: {
                participants: {
                  some: { user: { some: { email: user.email } } },
                },
              },
            },
          },
        ],
      },
    });
    if (accessible !== uniqueIds.length) {
      throw new ForbiddenException(
        "You cannot use participants outside your trips",
      );
    }
  }

  async assertExpensesAccessible(
    user: UserMetadata,
    expenseIds: number[],
  ): Promise<void> {
    if (this.isPrivileged(user) || expenseIds.length === 0) {
      return;
    }
    const uniqueIds = [...new Set(expenseIds)];
    const accessible = await this.database.expense.count({
      where: {
        id: { in: uniqueIds },
        trip: {
          participants: { some: { user: { some: { email: user.email } } } },
        },
      },
    });
    if (accessible !== uniqueIds.length) {
      throw new ForbiddenException(
        "You cannot use expenses outside your trips",
      );
    }
  }
}
