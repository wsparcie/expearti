import { ParticipantRole, Role } from "@prisma/client";

import { ForbiddenException, Injectable } from "@nestjs/common";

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
        participants: { some: { email: user.email } },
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
          some: { email: user.email, role: ParticipantRole.ORGANIZER },
        },
      },
      select: { id: true },
    });
    if (trip === null) {
      throw new ForbiddenException("Only trip organizers can do this");
    }
  }
}
