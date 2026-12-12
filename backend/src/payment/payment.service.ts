import { Payment, Role } from "@prisma/client";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { isUniqueConstraintError } from "../common/prisma-errors";
import { CurrencyService } from "../currency/currency.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreatePaymentDto } from "./dto/create-payment.dto";
import { PaymentResponseDto } from "./dto/payment-response.dto";
import { UpdatePaymentDto } from "./dto/update-payment.dto";

@Injectable()
export class PaymentService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly currencyService: CurrencyService,
    private readonly ownership: OwnershipService,
  ) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  async create(
    createPaymentDto: CreatePaymentDto,
    user: UserMetadata,
  ): Promise<PaymentResponseDto> {
    if (createPaymentDto.idempotencyKey !== undefined) {
      const existing = await this.findByIdempotencyKey(
        createPaymentDto.idempotencyKey,
        user,
      );
      if (existing !== null) {
        return existing;
      }
    }
    if (createPaymentDto.tripId === undefined) {
      if (!this.isPrivileged(user)) {
        throw new ForbiddenException("Payment must belong to a trip");
      }
    } else {
      await this.ownership.assertTripMember(user, createPaymentDto.tripId);
      await this.ownership.assertTripOpen(user, createPaymentDto.tripId);
    }
    if (createPaymentDto.participantId !== undefined) {
      await this.ownership.assertParticipantsAccessible(user, [
        createPaymentDto.participantId,
      ]);
    }
    if (createPaymentDto.expenseId !== undefined) {
      await this.ownership.assertExpensesAccessible(user, [
        createPaymentDto.expenseId,
      ]);
    }
    const exchangeRate = await this.currencyService.getExchangeRate(
      createPaymentDto.originalCurrency,
      "PLN",
    );
    const amountPLN = await this.currencyService.convertToPLN(
      createPaymentDto.originalAmount,
      createPaymentDto.originalCurrency,
    );
    let payment: Payment;
    try {
      payment = await this.databaseService.payment.create({
        data: {
          title: createPaymentDto.title,
          description: createPaymentDto.description,
          originalAmount: createPaymentDto.originalAmount,
          originalCurrency: createPaymentDto.originalCurrency,
          amountPLN,
          exchangeRate,
          participantId: createPaymentDto.participantId,
          tripId: createPaymentDto.tripId,
          expenseId: createPaymentDto.expenseId,
          idempotencyKey: createPaymentDto.idempotencyKey,
          createdBy: user.email,
          paymentDate:
            createPaymentDto.paymentDate != null &&
            createPaymentDto.paymentDate !== ""
              ? new Date(createPaymentDto.paymentDate)
              : new Date(),
        },
      });
    } catch (error) {
      // A concurrent request with the same idempotency key won the race.
      if (
        createPaymentDto.idempotencyKey !== undefined &&
        isUniqueConstraintError(error)
      ) {
        const existing = await this.findByIdempotencyKey(
          createPaymentDto.idempotencyKey,
          user,
        );
        if (existing !== null) {
          return existing;
        }
      }
      throw error;
    }
    return this.transformPayment(payment);
  }

  private async findByIdempotencyKey(
    idempotencyKey: string,
    user: UserMetadata,
  ): Promise<PaymentResponseDto | null> {
    const existing = await this.databaseService.payment.findUnique({
      where: { idempotencyKey },
    });
    if (existing === null) {
      return null;
    }
    await this.assertPaymentAccess(user, existing);
    return this.transformPayment(existing);
  }

  async findAll(
    user: UserMetadata,
    options?: {
      skip?: number;
      take?: number;
      orderBy?: Record<string, string>;
    },
  ): Promise<PaymentResponseDto[]> {
    const where = this.isPrivileged(user)
      ? { isArchived: false }
      : {
          isArchived: false,
          trip: {
            participants: { some: { user: { some: { email: user.email } } } },
          },
        };
    const payments = await this.databaseService.payment.findMany({
      where,
      orderBy: options?.orderBy ?? { createdAt: "desc" },
      skip: options?.skip,
      take: options?.take,
    });
    return payments.map((payment) => this.transformPayment(payment));
  }

  async findOne(id: number, user: UserMetadata): Promise<PaymentResponseDto> {
    const payment = await this.databaseService.payment.findUnique({
      where: { id },
    });
    if (payment === null) {
      throw new NotFoundException(`Payment with id ${id.toString()} not found`);
    }
    await this.assertPaymentAccess(user, payment);
    return this.transformPayment(payment);
  }

  async update(
    id: number,
    user: UserMetadata,
    updatePaymentDto: UpdatePaymentDto,
  ): Promise<PaymentResponseDto> {
    const payment = await this.databaseService.payment.findUnique({
      where: { id },
    });
    if (payment === null) {
      throw new NotFoundException(`Payment with id ${id.toString()} not found`);
    }
    await this.assertPaymentAccess(user, payment);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: payment.createdBy,
      tripId: payment.tripId,
    });
    if (payment.tripId !== null) {
      await this.ownership.assertTripOpen(user, payment.tripId);
    }
    if (
      updatePaymentDto.tripId !== undefined &&
      updatePaymentDto.tripId !== payment.tripId
    ) {
      throw new ForbiddenException("Cannot move a payment to another trip");
    }
    if (updatePaymentDto.participantId !== undefined) {
      await this.ownership.assertParticipantsAccessible(user, [
        updatePaymentDto.participantId,
      ]);
    }
    if (updatePaymentDto.expenseId !== undefined) {
      await this.ownership.assertExpensesAccessible(user, [
        updatePaymentDto.expenseId,
      ]);
    }
    const {
      tripId: _tripId,
      idempotencyKey: _key,
      ...updateData
    } = updatePaymentDto;
    const updated = await this.databaseService.payment.update({
      where: { id },
      data: updateData,
    });
    return this.transformPayment(updated);
  }

  async remove(id: number, user: UserMetadata): Promise<PaymentResponseDto> {
    const payment = await this.databaseService.payment.findUnique({
      where: { id },
    });
    if (payment === null) {
      throw new NotFoundException(`Payment with id ${id.toString()} not found`);
    }
    await this.assertPaymentAccess(user, payment);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: payment.createdBy,
      tripId: payment.tripId,
    });
    if (payment.tripId !== null) {
      await this.ownership.assertTripOpen(user, payment.tripId);
    }
    const archived = await this.databaseService.payment.update({
      where: { id },
      data: { isArchived: true },
    });
    return this.transformPayment(archived);
  }

  private async assertPaymentAccess(
    user: UserMetadata,
    payment: Payment,
  ): Promise<void> {
    if (this.isPrivileged(user)) {
      return;
    }
    if (payment.tripId === null) {
      throw new ForbiddenException("You do not have access to this payment");
    }
    await this.ownership.assertTripMember(user, payment.tripId);
  }

  private transformPayment(payment: Payment): PaymentResponseDto {
    return {
      id: payment.id,
      title: payment.title ?? undefined,
      description: payment.description ?? undefined,
      originalAmount: Number(payment.originalAmount),
      originalCurrency: payment.originalCurrency,
      amountPLN: Number(payment.amountPLN),
      exchangeRate: Number(payment.exchangeRate),
      paymentDate: payment.paymentDate,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
      isArchived: payment.isArchived,
      participantId: payment.participantId ?? undefined,
      tripId: payment.tripId ?? undefined,
      expenseId: payment.expenseId ?? undefined,
    };
  }
}
