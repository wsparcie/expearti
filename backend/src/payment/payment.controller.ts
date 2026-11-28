import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";

import { QueryParser } from "../parsers/parser";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreatePaymentDto } from "./dto/create-payment.dto";
import { PaymentResponseDto } from "./dto/payment-response.dto";
import { UpdatePaymentDto } from "./dto/update-payment.dto";
import { PaymentService } from "./payment.service";

@ApiTags("payments")
@Controller("payments")
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post()
  @ApiOperation({ summary: "Create a new payment" })
  @ApiResponse({
    status: 201,
    description: "The payment has been successfully created",
    type: PaymentResponseDto,
  })
  @ApiBearerAuth("access-token")
  async create(
    @Request() request: { user: UserMetadata },
    @Body() createPaymentDto: CreatePaymentDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentService.create(createPaymentDto, request.user);
  }

  @Get()
  @ApiOperation({ summary: "Get all payments" })
  @ApiQuery({ name: "skip", required: false, type: Number })
  @ApiQuery({ name: "take", required: false, type: Number })
  @ApiQuery({
    name: "orderBy",
    required: false,
    description: "Order by field:direction [createdAt:desc, amountPLN:asc]",
  })
  @ApiResponse({
    status: 200,
    description: "Return all payments.",
    type: [PaymentResponseDto],
  })
  @ApiBearerAuth("access-token")
  async findAll(
    @Request() request: { user: UserMetadata },
    @Query("skip") skip?: string,
    @Query("take") take?: string,
    @Query("orderBy") orderBy?: string,
  ): Promise<PaymentResponseDto[]> {
    const parsed = QueryParser.parseQueryParameters({ skip, take, orderBy });
    return this.paymentService.findAll(request.user, parsed);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a payment" })
  @ApiResponse({
    status: 200,
    description: "Return the payment.",
    type: PaymentResponseDto,
  })
  @ApiResponse({ status: 404, description: "Payment not found." })
  @ApiBearerAuth("access-token")
  async findOne(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentService.findOne(Number(id), request.user);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a payment" })
  @ApiResponse({
    status: 200,
    description: "The payment has been successfully updated.",
    type: PaymentResponseDto,
  })
  @ApiResponse({ status: 404, description: "Payment not found." })
  @ApiBearerAuth("access-token")
  async update(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
    @Body() updatePaymentDto: UpdatePaymentDto,
  ): Promise<PaymentResponseDto> {
    return this.paymentService.update(Number(id), request.user, updatePaymentDto);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Archive a payment" })
  @ApiResponse({
    status: 200,
    description: "The payment has been successfully archived.",
    type: PaymentResponseDto,
  })
  @ApiResponse({ status: 404, description: "Payment not found." })
  @ApiBearerAuth("access-token")
  async remove(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentService.remove(Number(id), request.user);
  }
}
