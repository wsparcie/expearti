import { ParticipantRole, Prisma, Role } from "@prisma/client";

import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";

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

  private async ensureCreatorParticipant(
    user: UserMetadata,
  ): Promise<number | null> {
    if (user.role === Role.ADMIN || user.role === Role.TRIPCOORD) {
      return null;
    }
    const account = await this.database.user.findUnique({
      where: { email: user.email },
      select: { participantId: true, username: true },
    });
    if (account === null) {
      return null;
    }
    if (account.participantId !== null) {
      return account.participantId;
    }
    const participant = await this.database.participant.create({
      data: {
        name: account.username ?? "Organizer",
        role: ParticipantRole.ORGANIZER,
        createdBy: user.email,
        user: { connect: { email: user.email } },
      },
      select: { id: true },
    });
    return participant.id;
  }

  async create(createTripDto: CreateTripDto, user: UserMetadata) {
    const { participantsIds, expensesIds, ...tripData } = createTripDto;
    if (participantsIds !== undefined && participantsIds.length > 0) {
      await this.ownership.assertParticipantsAccessible(user, participantsIds);
    }
    if (expensesIds !== undefined && expensesIds.length > 0) {
      await this.ownership.assertExpensesAccessible(user, expensesIds);
    }
    const creatorParticipantId = await this.ensureCreatorParticipant(user);
    const connectIds = [
      ...new Set([
        ...(participantsIds ?? []),
        ...(creatorParticipantId === null ? [] : [creatorParticipantId]),
      ]),
    ];
    return this.database.trip.create({
      data: {
        ...tripData,
        ...(connectIds.length > 0 && {
          participants: {
            connect: connectIds.map((id) => ({ id })),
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
    return {
      participants: { some: { user: { some: { email: user.email } } } },
    };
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
    if (trip.isArchived) {
      throw new ForbiddenException("Trip is closed and cannot be modified");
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
