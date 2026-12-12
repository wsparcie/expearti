import { Prisma, Role } from "@prisma/client";

import { Injectable, NotFoundException } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateCalendarDto } from "./dto/create-calendar.dto";
import { UpdateCalendarDto } from "./dto/update-calendar.dto";

@Injectable()
export class CalendarService {
  constructor(
    private database: DatabaseService,
    private ownership: OwnershipService,
  ) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  private accessibleWhere(user: UserMetadata): Prisma.CalendarEventWhereInput {
    if (this.isPrivileged(user)) {
      return {};
    }
    return {
      OR: [
        { createdBy: user.email },
        {
          trip: {
            participants: { some: { user: { some: { email: user.email } } } },
          },
        },
      ],
    };
  }

  async create(createDto: CreateCalendarDto, user: UserMetadata) {
    if (createDto.tripId !== undefined) {
      await this.ownership.assertTripMember(user, createDto.tripId);
    }
    return this.database.calendarEvent.create({
      data: {
        title: createDto.title,
        description: createDto.description,
        startDate: new Date(createDto.startDate),
        endDate: new Date(createDto.endDate),
        tripId: createDto.tripId,
        createdBy: user.email,
      },
    });
  }

  async findAll(user: UserMetadata) {
    return this.database.calendarEvent.findMany({
      where: this.accessibleWhere(user),
      orderBy: { startDate: "asc" },
    });
  }

  async findOne(id: number, user: UserMetadata) {
    const event = await this.database.calendarEvent.findFirst({
      where: { id, ...this.accessibleWhere(user) },
    });
    if (event === null) {
      throw new NotFoundException(
        `Calendar event with ID ${id.toString()} not found`,
      );
    }
    return event;
  }

  async update(id: number, updateDto: UpdateCalendarDto, user: UserMetadata) {
    const event = await this.findOne(id, user);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: event.createdBy,
      tripId: event.tripId,
    });
    if (updateDto.tripId !== undefined) {
      await this.ownership.assertTripMember(user, updateDto.tripId);
    }
    return this.database.calendarEvent.update({
      where: { id },
      data: {
        title: updateDto.title,
        description: updateDto.description,
        startDate:
          updateDto.startDate === undefined
            ? undefined
            : new Date(updateDto.startDate),
        endDate:
          updateDto.endDate === undefined
            ? undefined
            : new Date(updateDto.endDate),
        tripId: updateDto.tripId,
      },
    });
  }

  async remove(id: number, user: UserMetadata) {
    const event = await this.findOne(id, user);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: event.createdBy,
      tripId: event.tripId,
    });
    return this.database.calendarEvent.delete({ where: { id } });
  }
}
