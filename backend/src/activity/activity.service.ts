import { Activity, Prisma, Role } from "@prisma/client";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { DatabaseService } from "../database/database.service";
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
    }
    return this.database.activity.create({
      data: createActivityDto,
    });
  }

  async findAll(options: ActivityOptions | undefined, user: UserMetadata) {
    const where = {
      ...options?.where,
      ...(this.isPrivileged(user)
        ? {}
        : { trip: { participants: { some: { user: { some: { email: user.email } } } } } }),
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
    // strip tripId to prevent cross-trip reassignment (#finding-2)
    const { tripId: _t, ...safeDto } = updateActivityDto;
    return this.database.activity.update({
      where: { id },
      data: safeDto,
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
