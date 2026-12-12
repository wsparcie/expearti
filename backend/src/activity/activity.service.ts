import { Activity, Prisma, Role } from "@prisma/client";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateActivityDto } from "./dto/create-activity.dto";
import { UpdateActivityDto } from "./dto/update-activity.dto";

interface ActivityOptions {
  where?: Prisma.ActivityWhereInput;
  orderBy?: Prisma.ActivityOrderByWithRelationInput;
  skip?: number;
  take?: number;
}

@Injectable()
export class ActivityService {
  constructor(
    private database: DatabaseService,
    private ownership: OwnershipService,
  ) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  async create(createActivityDto: CreateActivityDto, user: UserMetadata) {
    if (createActivityDto.tripId === undefined) {
      if (!this.isPrivileged(user)) {
        throw new ForbiddenException("Activity must belong to a trip");
      }
    } else {
      await this.ownership.assertTripMember(user, createActivityDto.tripId);
      await this.ownership.assertTripOpen(user, createActivityDto.tripId);
    }
    if (
      createActivityDto.participantsIds !== undefined &&
      createActivityDto.participantsIds.length > 0
    ) {
      await this.ownership.assertParticipantsAccessible(
        user,
        createActivityDto.participantsIds,
      );
    }
    if (
      createActivityDto.expensesIds !== undefined &&
      createActivityDto.expensesIds.length > 0
    ) {
      await this.ownership.assertExpensesAccessible(
        user,
        createActivityDto.expensesIds,
      );
    }
    return this.database.activity.create({
      data: {
        name: createActivityDto.name,
        category: createActivityDto.category,
        place: createActivityDto.place,
        startDate:
          createActivityDto.startDate === undefined
            ? undefined
            : new Date(createActivityDto.startDate),
        endDate:
          createActivityDto.endDate === undefined
            ? undefined
            : new Date(createActivityDto.endDate),
        note: createActivityDto.note,
        tripId: createActivityDto.tripId,
        createdBy: user.email,
      },
    });
  }

  async findAll(options: ActivityOptions | undefined, user: UserMetadata) {
    const where = {
      ...options?.where,
      ...(this.isPrivileged(user)
        ? {}
        : {
            trip: {
              participants: { some: { user: { some: { email: user.email } } } },
            },
          }),
    };
    return this.database.activity.findMany({
      where,
      orderBy: options?.orderBy,
      skip: options?.skip,
      take: options?.take,
    });
  }

  async findOne(id: number, user: UserMetadata) {
    const activity = await this.database.activity.findUnique({
      where: { id },
    });
    if (activity === null) {
      throw new NotFoundException(`Activity with id ${String(id)} not found`);
    }
    await this.assertActivityAccess(user, activity);
    return activity;
  }

  async update(
    id: number,
    user: UserMetadata,
    updateActivityDto: UpdateActivityDto,
  ) {
    const activity = await this.database.activity.findUnique({
      where: { id },
    });
    if (activity === null) {
      throw new NotFoundException(`Activity with id ${String(id)} not found`);
    }
    await this.assertActivityAccess(user, activity);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: activity.createdBy,
      tripId: activity.tripId,
    });
    if (activity.tripId !== null) {
      await this.ownership.assertTripOpen(user, activity.tripId);
    }
    if (
      updateActivityDto.tripId !== undefined &&
      updateActivityDto.tripId !== activity.tripId
    ) {
      throw new ForbiddenException("Cannot move an activity to another trip");
    }
    if (
      updateActivityDto.participantsIds !== undefined &&
      updateActivityDto.participantsIds.length > 0
    ) {
      await this.ownership.assertParticipantsAccessible(
        user,
        updateActivityDto.participantsIds,
      );
    }
    if (
      updateActivityDto.expensesIds !== undefined &&
      updateActivityDto.expensesIds.length > 0
    ) {
      await this.ownership.assertExpensesAccessible(
        user,
        updateActivityDto.expensesIds,
      );
    }
    const { tripId: _tripId, ...updateData } = updateActivityDto;
    return this.database.activity.update({
      where: { id },
      data: updateData,
    });
  }

  async remove(id: number, user: UserMetadata) {
    const activity = await this.database.activity.findUnique({
      where: { id },
    });
    if (activity === null) {
      throw new NotFoundException(`Activity with id ${String(id)} not found`);
    }
    await this.assertActivityAccess(user, activity);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: activity.createdBy,
      tripId: activity.tripId,
    });
    if (activity.tripId !== null) {
      await this.ownership.assertTripOpen(user, activity.tripId);
    }
    return this.database.activity.delete({ where: { id } });
  }

  private async assertActivityAccess(
    user: UserMetadata,
    activity: Activity,
  ): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    if (activity.tripId === null) {
      throw new ForbiddenException("You do not have access to this activity");
    }
    await this.ownership.assertTripMember(user, activity.tripId);
  }
}
