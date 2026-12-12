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
    // Only global admins bypass trip-level ownership. TRIPCOORD is a support
    // role, not a superuser: a coordinator must still be a member/organizer of
    // a trip to act on it, otherwise it could read or mutate any tenant's data.
    return user.role === Role.ADMIN;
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

  /**
   * Per-object write authorization: only the creator, a trip organizer of the
   * record's trip, or a privileged user may change or delete a trip record
   * (expense, payment, activity, note, calendar event). Other trip members keep
   * read access (records are shared within a trip) but cannot modify someone
   * else's record. Legacy rows without a recorded creator stay editable by trip
   * members so an upgrade does not lock people out of existing data.
   */
  async assertCanModifyRecord(
    user: UserMetadata,
    record: { createdBy: string | null; tripId: number | null },
  ): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    if (record.createdBy !== null) {
      if (record.createdBy === user.email) {
        return;
      }
      if (record.tripId !== null) {
        const trip = await this.database.trip.findFirst({
          where: {
            id: record.tripId,
            participants: {
              some: {
                user: { some: { email: user.email } },
                role: ParticipantRole.ORGANIZER,
              },
            },
          },
          select: { id: true },
        });
        if (trip !== null) {
          return;
        }
      }
      throw new ForbiddenException(
        "You can only modify records that you created",
      );
    }
    if (record.tripId !== null) {
      await this.assertTripMember(user, record.tripId);
      return;
    }
    throw new ForbiddenException(
      "You can only modify records that you created",
    );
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
