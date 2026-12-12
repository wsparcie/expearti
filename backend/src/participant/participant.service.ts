import { ParticipantRole, Prisma, Role } from "@prisma/client";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateParticipantDto } from "./dto/create-participant.dto";
import { UpdateParticipantDto } from "./dto/update-participant.dto";

interface ParticipantOptions {
  where?: Prisma.ParticipantWhereInput;
  orderBy?: Prisma.ParticipantOrderByWithRelationInput;
  skip?: number;
  take?: number;
  include?: Prisma.ParticipantInclude;
}

@Injectable()
export class ParticipantService {
  constructor(
    private database: DatabaseService,
    private ownership: OwnershipService,
  ) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  private visibleWhere(user: UserMetadata): Prisma.ParticipantWhereInput {
    if (this.isPrivileged(user)) {
      return {};
    }
    return {
      OR: [
        { user: { some: { email: user.email } } },
        { createdBy: user.email },
        {
          trips: {
            some: {
              participants: { some: { user: { some: { email: user.email } } } },
            },
          },
        },
      ],
    };
  }

  private manageableWhere(user: UserMetadata): Prisma.ParticipantWhereInput {
    if (this.isPrivileged(user)) {
      return {};
    }
    return {
      OR: [
        { user: { some: { email: user.email } } },
        { createdBy: user.email },
        {
          trips: {
            some: {
              participants: {
                some: {
                  user: { some: { email: user.email } },
                  role: ParticipantRole.ORGANIZER,
                },
              },
            },
          },
        },
      ],
    };
  }

  private scopedInclude(
    user: UserMetadata,
    include?: Prisma.ParticipantInclude,
  ): Prisma.ParticipantInclude | undefined {
    if (include === undefined || this.isPrivileged(user)) {
      return include;
    }
    return {
      ...(include.trips === true && {
        trips: {
          where: {
            participants: { some: { user: { some: { email: user.email } } } },
          },
        },
      }),
      ...(include.expenses === true && {
        expenses: {
          where: {
            trip: {
              participants: { some: { user: { some: { email: user.email } } } },
            },
          },
        },
      }),
    };
  }

  async create(createParticipantDto: CreateParticipantDto, user: UserMetadata) {
    const { tripsIds, expensesIds, ...participantData } = createParticipantDto;
    if (tripsIds !== undefined && tripsIds.length > 0) {
      await Promise.all(
        tripsIds.map(async (tripId) =>
          this.ownership.assertTripOwner(user, tripId),
        ),
      );
    }
    if (expensesIds !== undefined && expensesIds.length > 0) {
      await this.ownership.assertExpensesAccessible(user, expensesIds);
    }
    return this.database.participant.create({
      data: {
        ...participantData,
        createdBy: user.email,
        ...(tripsIds !== undefined &&
          tripsIds.length > 0 && {
            trips: {
              connect: tripsIds.map((id) => ({ id })),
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

  async findAll(options: ParticipantOptions | undefined, user: UserMetadata) {
    return this.database.participant.findMany({
      where: {
        isArchived: false,
        ...options?.where,
        ...this.visibleWhere(user),
      },
      orderBy: options?.orderBy,
      skip: options?.skip,
      take: options?.take,
      include: this.scopedInclude(user, options?.include),
    });
  }

  async findOne(id: number, user: UserMetadata) {
    const participant = await this.database.participant.findFirst({
      where: { id, ...this.visibleWhere(user) },
    });
    if (participant === null) {
      throw new NotFoundException(
        `Participant with ID ${id.toString()} not found`,
      );
    }
    return participant;
  }

  async update(
    id: number,
    updateParticipantDto: UpdateParticipantDto,
    user: UserMetadata,
  ) {
    const participant = await this.database.participant.findFirst({
      where: { id, ...this.manageableWhere(user) },
      include: {
        trips: { select: { id: true } },
        expenses: { select: { id: true } },
      },
    });
    if (participant === null) {
      throw new NotFoundException(
        `Participant with ID ${id.toString()} not found`,
      );
    }

    const { tripsIds, expensesIds, role, ...participantData } =
      updateParticipantDto;
    if (role !== undefined && !this.isPrivileged(user)) {
      throw new ForbiddenException(
        "Only administrators can change a participant's role",
      );
    }
    if (tripsIds !== undefined) {
      const currentTripIds = new Set(participant.trips.map((trip) => trip.id));
      const nextTripIds = new Set(tripsIds);
      const changedTripIds = [
        ...new Set([
          ...tripsIds.filter((tripId) => !currentTripIds.has(tripId)),
          ...participant.trips
            .map((trip) => trip.id)
            .filter((tripId) => !nextTripIds.has(tripId)),
        ]),
      ];
      await Promise.all(
        changedTripIds.map(async (tripId) =>
          this.ownership.assertTripOwner(user, tripId),
        ),
      );
    }
    if (expensesIds !== undefined) {
      const currentExpenseIds = new Set(
        participant.expenses.map((expense) => expense.id),
      );
      const nextExpenseIds = new Set(expensesIds);
      const changedExpenseIds = [
        ...new Set([
          ...expensesIds.filter(
            (expenseId) => !currentExpenseIds.has(expenseId),
          ),
          ...participant.expenses
            .map((expense) => expense.id)
            .filter((expenseId) => !nextExpenseIds.has(expenseId)),
        ]),
      ];
      await this.ownership.assertExpensesAccessible(user, changedExpenseIds);
    }

    return this.database.participant.update({
      where: { id },
      data: {
        ...participantData,
        ...(role !== undefined && { role }),
        ...(tripsIds !== undefined && {
          trips:
            tripsIds.length > 0
              ? {
                  set: tripsIds.map((tripId) => ({ id: tripId })),
                }
              : {
                  set: [],
                },
        }),
        ...(expensesIds !== undefined && {
          expenses:
            expensesIds.length > 0
              ? {
                  set: expensesIds.map((expenseId) => ({ id: expenseId })),
                }
              : {
                  set: [],
                },
        }),
      },
    });
  }

  async remove(id: number, user: UserMetadata) {
    const participant = await this.database.participant.findFirst({
      where: { id, ...this.manageableWhere(user) },
    });
    if (participant === null) {
      throw new NotFoundException(
        `Participant with ID ${id.toString()} not found`,
      );
    }
    return this.database.participant.update({
      where: { id },
      data: {
        name: "Deleted",
        note: null,
        isArchived: true,
      },
    });
  }
}
