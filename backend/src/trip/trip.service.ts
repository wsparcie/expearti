import { Prisma, Role } from "@prisma/client";

import { Injectable, NotFoundException } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateTripDto } from "./dto/create-trip.dto";
import { UpdateTripDto } from "./dto/update-trip.dto";

interface TripOptions {
  where?: Prisma.TripWhereInput;
  orderBy?: Prisma.TripOrderByWithRelationInput;
  skip?: number;
  take?: number;
  include?: Prisma.TripInclude;
}

@Injectable()
export class TripService {
  constructor(
    private database: DatabaseService,
    private ownership: OwnershipService,
  ) {}

  async create(createTripDto: CreateTripDto, user: UserMetadata) {
    const { participantsIds, expensesIds, ...tripData } = createTripDto;
    if (participantsIds !== undefined && participantsIds.length > 0) {
      await this.ownership.assertParticipantsAccessible(user, participantsIds);
    }
    if (expensesIds !== undefined && expensesIds.length > 0) {
      await this.ownership.assertExpensesAccessible(user, expensesIds);
    }
    return this.database.trip.create({
      data: {
        ...tripData,
        ...(participantsIds !== undefined &&
          participantsIds.length > 0 && {
            participants: {
              connect: participantsIds.map((id) => ({ id })),
            },
          }),
        ...(expensesIds !== undefined &&
          expensesIds.length > 0 && {
            expenses: {
              connect: expensesIds.map((id) => ({ id })),
            },
          }),
      },
    });
  }

  private memberWhere(user: UserMetadata): Prisma.TripWhereInput {
    if (user.role === Role.ADMIN || user.role === Role.TRIPCOORD) {
      return {};
    }
    return { participants: { some: { user: { some: { email: user.email } } } } };
  }

  async findAll(options: TripOptions | undefined, user: UserMetadata) {
    const where = {
      ...options?.where,
      ...this.memberWhere(user),
    };
    return this.database.trip.findMany({
      where,
      orderBy: options?.orderBy,
      skip: options?.skip,
      take: options?.take,
      include: options?.include,
    });
  }

  async findOne(id: number, user: UserMetadata, include?: Prisma.TripInclude) {
    await this.ownership.assertTripMember(user, id);
    const trip = await this.database.trip.findUnique({
      where: { id },
      include,
    });
    if (trip === null) {
      throw new NotFoundException(`Trip with ID ${id.toString()} not found`);
    }
    return trip;
  }

  async update(id: number, user: UserMetadata, updateTripDto: UpdateTripDto) {
    await this.ownership.assertTripOwner(user, id);
    const trip = await this.database.trip.findUnique({ where: { id } });
    if (trip === null) {
      throw new NotFoundException(`Trip with ID ${id.toString()} not found`);
    }

    const { participantsIds, expensesIds, ...tripData } = updateTripDto;
    if (participantsIds !== undefined && participantsIds.length > 0) {
      await this.ownership.assertParticipantsAccessible(user, participantsIds);
    }
    if (expensesIds !== undefined && expensesIds.length > 0) {
      await this.ownership.assertExpensesAccessible(user, expensesIds);
    }

    return this.database.trip.update({
      where: { id },
      data: {
        ...tripData,
        ...(participantsIds !== undefined && {
          participants: {
            set: participantsIds.map((participantId) => ({
              id: participantId,
            })),
          },
        }),
        ...(expensesIds !== undefined && {
          expenses: {
            set: expensesIds.map((expenseId) => ({ id: expenseId })),
          },
        }),
      },
    });
  }

  async remove(id: number, user: UserMetadata) {
    await this.ownership.assertTripOwner(user, id);
    const trip = await this.database.trip.findUnique({ where: { id } });
    if (trip === null) {
      throw new NotFoundException(`Trip with ID ${id.toString()} not found`);
    }
    const deletedTrip = await this.database.trip.delete({ where: { id } });
    return deletedTrip;
  }
}
