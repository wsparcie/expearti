import { Expense, Prisma, Role } from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { isUniqueConstraintError } from "../common/prisma-errors";
import { CurrencyExpenseService } from "../currency/currency-expense.service";
import { DatabaseService } from "../database/database.service";
import { EmailQueueService } from "../email/email-queue.service";
import { NotificationsService } from "../notifications/notifications.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateExpenseDto } from "./dto/create-expense.dto";
import { ExpenseMetadata } from "./dto/expense-metadata.dto";
import { UpdateExpenseDto } from "./dto/update-expense.dto";

interface ExpenseOptions {
  where?: Prisma.ExpenseWhereInput;
  orderBy?: Prisma.ExpenseOrderByWithRelationInput;
  skip?: number;
  take?: number;
}

@Injectable()
export class ExpenseService {
  constructor(
    private database: DatabaseService,
    private currencyExpense: CurrencyExpenseService,
    private ownership: OwnershipService,
    private emailQueue: EmailQueueService,
    private notifications: NotificationsService,
  ) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  private memberWhere(user: UserMetadata): Prisma.ExpenseWhereInput {
    if (this.isPrivileged(user)) {
      return {};
    }
    return {
      trip: {
        participants: { some: { user: { some: { email: user.email } } } },
      },
    };
  }

  private async resolveMoney(
    amount: Decimal | number | null | undefined,
    currency: string,
  ): Promise<{ exchangeRate: Decimal | null; amountPLN: Decimal | null }> {
    if (amount === null || amount === undefined) {
      return { exchangeRate: null, amountPLN: null };
    }
    const info = await this.currencyExpense.getExchangeRateInfo(currency);
    const exchangeRate = new Decimal(info.rate).toDecimalPlaces(
      6,
      Decimal.ROUND_HALF_UP,
    );
    const amountPLN = new Decimal(amount)
      .mul(exchangeRate)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    return { exchangeRate, amountPLN };
  }

  async create(createExpenseDto: CreateExpenseDto, user: UserMetadata) {
    if (createExpenseDto.idempotencyKey !== undefined) {
      const existing = await this.findByIdempotencyKey(
        createExpenseDto.idempotencyKey,
        user,
      );
      if (existing !== null) {
        return existing;
      }
    }
    if (createExpenseDto.tripId === undefined) {
      if (!this.isPrivileged(user)) {
        throw new ForbiddenException("Expense must belong to a trip");
      }
    } else {
      await this.ownership.assertTripMember(user, createExpenseDto.tripId);
      await this.ownership.assertTripOpen(user, createExpenseDto.tripId);
    }
    if (createExpenseDto.participantId !== undefined) {
      await this.ownership.assertParticipantsAccessible(user, [
        createExpenseDto.participantId,
      ]);
    }
    const money = await this.resolveMoney(
      createExpenseDto.amount,
      createExpenseDto.currency,
    );
    let expense: Expense;
    try {
      expense = await this.database.expense.create({
        data: {
          title: createExpenseDto.title,
          category: createExpenseDto.category,
          recipientName: createExpenseDto.recipientName,
          recipientIban: createExpenseDto.recipientIban,
          quantity: createExpenseDto.quantity,
          currency: createExpenseDto.currency,
          amount: createExpenseDto.amount,
          amountPLN: money.amountPLN,
          exchangeRate: money.exchangeRate,
          budgetLeft: createExpenseDto.budgetLeft,
          note: createExpenseDto.note,
          participantId: createExpenseDto.participantId,
          tripId: createExpenseDto.tripId,
          idempotencyKey: createExpenseDto.idempotencyKey,
          createdBy: user.email,
        },
      });
    } catch (error) {
      // A concurrent request with the same idempotency key won the race.
      if (
        createExpenseDto.idempotencyKey !== undefined &&
        isUniqueConstraintError(error)
      ) {
        const existing = await this.findByIdempotencyKey(
          createExpenseDto.idempotencyKey,
          user,
        );
        if (existing !== null) {
          return existing;
        }
      }
      throw error;
    }

    try {
      await this.notifyNewExpense(expense);
    } catch {}

    return this.transformExpense(expense);
  }

  private async findByIdempotencyKey(
    idempotencyKey: string,
    user: UserMetadata,
  ): Promise<ExpenseMetadata | null> {
    const existing = await this.database.expense.findUnique({
      where: { idempotencyKey },
    });
    if (existing === null) {
      return null;
    }
    await this.assertExpenseAccess(user, existing);
    return await this.addCurrencyInfo(this.transformExpense(existing));
  }

  private async notifyNewExpense(expense: Expense): Promise<void> {
    if (expense.tripId === null) {
      return;
    }
    const trip = await this.database.trip.findUnique({
      where: { id: expense.tripId },
      select: {
        title: true,
        participants: { select: { user: { select: { email: true } } } },
      },
    });
    if (trip === null) {
      return;
    }
    const payer =
      expense.participantId === null
        ? null
        : await this.database.participant.findUnique({
            where: { id: expense.participantId },
            select: { user: { select: { email: true } } },
          });
    const payerEmails = new Set(payer?.user.map((account) => account.email));
    const amountText = `${expense.amount?.toString() ?? "?"} ${expense.currency}`;
    const recipients = trip.participants
      .flatMap((participant) =>
        participant.user.map((account) => account.email),
      )
      .filter((email) => !payerEmails.has(email));

    await Promise.all(
      recipients.map(async (email) => {
        if (!(await this.notifications.shouldNotify(email, "newExpenses"))) {
          return;
        }
        await this.emailQueue.addAuthEmailJob({
          to: email,
          subject: `New expense in "${trip.title}"`,
          text: `A new expense "${expense.title}" (${amountText}) was added to "${trip.title}".`,
        });
      }),
    );
  }

  async findAll(options: ExpenseOptions | undefined, user: UserMetadata) {
    const expenses = await this.database.expense.findMany({
      where: {
        ...options?.where,
        ...this.memberWhere(user),
      },
      orderBy: options?.orderBy,
      skip: options?.skip,
      take: options?.take,
    });
    const transformedExpenses = expenses.map((expense) =>
      this.transformExpense(expense),
    );
    return await Promise.all(
      transformedExpenses.map(
        async (expense) => await this.addCurrencyInfo(expense),
      ),
    );
  }

  async findOne(id: number, user: UserMetadata) {
    const expense = await this.database.expense.findUnique({ where: { id } });
    if (expense === null) {
      throw new NotFoundException(`Expense with id ${String(id)} not found`);
    }
    await this.assertExpenseAccess(user, expense);
    return await this.addCurrencyInfo(this.transformExpense(expense));
  }

  async update(
    id: number,
    user: UserMetadata,
    updateExpenseDto: UpdateExpenseDto,
  ) {
    const expense = await this.database.expense.findUnique({ where: { id } });
    if (expense === null) {
      throw new NotFoundException(`Expense with id ${String(id)} not found`);
    }
    await this.assertExpenseAccess(user, expense);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: expense.createdBy,
      tripId: expense.tripId,
    });
    if (expense.tripId !== null) {
      await this.ownership.assertTripOpen(user, expense.tripId);
    }
    if (
      updateExpenseDto.tripId !== undefined &&
      updateExpenseDto.tripId !== expense.tripId
    ) {
      throw new ForbiddenException("Cannot move an expense to another trip");
    }
    if (updateExpenseDto.participantId !== undefined) {
      await this.ownership.assertParticipantsAccessible(user, [
        updateExpenseDto.participantId,
      ]);
    }
    let money: { exchangeRate?: Decimal | null; amountPLN?: Decimal | null } =
      {};
    if (
      updateExpenseDto.amount !== undefined ||
      updateExpenseDto.currency !== undefined
    ) {
      money = await this.resolveMoney(
        updateExpenseDto.amount ?? expense.amount,
        updateExpenseDto.currency ?? expense.currency,
      );
    }
    const {
      tripId: _tripId,
      idempotencyKey: _key,
      ...updateData
    } = updateExpenseDto;
    const updated = await this.database.expense.update({
      where: { id },
      data: { ...updateData, ...money },
    });
    return await this.addCurrencyInfo(this.transformExpense(updated));
  }

  async remove(id: number, user: UserMetadata) {
    const expense = await this.database.expense.findUnique({ where: { id } });
    if (expense === null) {
      throw new NotFoundException(`Expense with id ${String(id)} not found`);
    }
    await this.assertExpenseAccess(user, expense);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: expense.createdBy,
      tripId: expense.tripId,
    });
    if (expense.tripId !== null) {
      await this.ownership.assertTripOpen(user, expense.tripId);
    }
    const deleted = await this.database.expense.delete({ where: { id } });
    return this.transformExpense(deleted);
  }

  private async assertExpenseAccess(
    user: UserMetadata,
    expense: Expense,
  ): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    if (expense.tripId === null) {
      throw new ForbiddenException("You do not have access to this expense");
    }
    await this.ownership.assertTripMember(user, expense.tripId);
  }

  private async addCurrencyInfo(
    expense: ExpenseMetadata,
  ): Promise<ExpenseMetadata> {
    if (
      expense.amount !== null &&
      (expense.amountInPLN === null || expense.amountInPLN === undefined)
    ) {
      const rateInfo = await this.currencyExpense.getExchangeRateInfo(
        expense.currency,
      );
      expense.exchangeRate = rateInfo.rate;
      expense.amountInPLN =
        await this.currencyExpense.convertExpenseAmountToPLN(
          expense.amount,
          expense.currency,
        );
    }
    return expense;
  }

  private transformExpense(expense: Expense): ExpenseMetadata {
    return {
      id: expense.id,
      title: expense.title,
      recipientName: expense.recipientName,
      recipientIban: expense.recipientIban,
      quantity: expense.quantity,
      currency: expense.currency,
      amount: expense.amount === null ? null : Number(expense.amount),
      budgetLeft:
        expense.budgetLeft === null ? null : Number(expense.budgetLeft),
      category: expense.category,
      note: expense.note,
      createdAt: expense.createdAt,
      updatedAt: expense.updatedAt,
      isArchived: expense.isArchived,
      participantId: expense.participantId,
      tripId: expense.tripId,
      activityId: expense.activityId,
      amountInPLN: expense.amountPLN == null ? null : Number(expense.amountPLN),
      exchangeRate:
        expense.exchangeRate == null ? undefined : Number(expense.exchangeRate),
    };
  }
}
