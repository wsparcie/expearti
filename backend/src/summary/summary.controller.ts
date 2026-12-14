import { Role } from "@prisma/client";

import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Request,
  Res,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import type { Response } from "express";

import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles/role.decorator";
import { RoleGuard } from "../auth/roles/role.guard";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import {
  TripCloseResponseDto,
  TripSummaryResponseDto,
} from "./dto/summary-response.dto";
import { SummaryService } from "./summary.service";

function csvCell(value: string | number): string {
  const text = String(value);
  // prefix formula triggers with a tab to prevent spreadsheet injection (#finding-6)
  const safe = /^[=+\-@\t]/.test(text) ? `\t${text}` : text;
  return /[",\n\t]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

@ApiTags("summary")
@Controller("summary")
export class SummaryController {
  constructor(private readonly summaryService: SummaryService) {}

  @Get("trip/:id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Get trip summary",
    description: "Calculate and return summary for a trip",
  })
  @ApiParam({
    name: "id",
    type: "number",
    description: "Trip ID",
  })
  @ApiResponse({
    status: 200,
    description: "Trip summary calculated successfully",
    type: TripSummaryResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: "Trip not found",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD, Role.USER)
  @ApiBearerAuth("access-token")
  async getTripSummary(
    @Request() request: { user: UserMetadata },
    @Param("id", ParseIntPipe) id: number,
  ): Promise<TripSummaryResponseDto> {
    return this.summaryService.calculateSummary(id, request.user);
  }

  @Get("trip/:id/export")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @ApiOperation({
    summary: "Export trip settlement as CSV",
    description: "Download per-person totals and who-pays-whom as CSV",
  })
  @ApiParam({ name: "id", type: "number", description: "Trip ID" })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD, Role.USER)
  @ApiBearerAuth("access-token")
  async exportTripSummary(
    @Request() request: { user: UserMetadata },
    @Param("id", ParseIntPipe) id: number,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const summary = await this.summaryService.calculateSummary(
      id,
      request.user,
    );
    response.setHeader(
      "Content-Disposition",
      `attachment; filename="trip-${id.toString()}-settlement.csv"`,
    );

    const lines: string[] = [];
    lines.push("Per person");
    lines.push("Participant,Total spent,Expenses");
    for (const person of summary.participantExpenses) {
      lines.push(
        [
          csvCell(person.name),
          csvCell(person.totalSpent.toFixed(2)),
          csvCell(person.expenseCount),
        ].join(","),
      );
    }
    lines.push("");
    lines.push("Settlement (who pays whom)");
    lines.push("From,To,Amount");
    for (const payment of summary.paymentSummary) {
      lines.push(
        [
          csvCell(payment.from),
          csvCell(payment.to),
          csvCell(payment.amount.toFixed(2)),
        ].join(","),
      );
    }
    lines.push("");
    lines.push(`Total expenses,${csvCell(summary.totalExpenses.toFixed(2))}`);
    return lines.join("\r\n");
  }

  @Post("trip/:id/close")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Close trip and send email notifications",
    description: "Close a trip, calculate expense summaries and send emails",
  })
  @ApiParam({
    name: "id",
    type: "number",
    description: "Trip ID",
  })
  @ApiResponse({
    status: 200,
    description: "Trip closed successfully and emails sent",
    type: TripCloseResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: "Trip not found",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD)
  @ApiBearerAuth("access-token")
  async closeTrip(
    @Request() request: { user: UserMetadata },
    @Param("id", ParseIntPipe) id: number,
  ): Promise<TripCloseResponseDto> {
    return this.summaryService.closeTripWithEmail(id, request.user);
  }
}
