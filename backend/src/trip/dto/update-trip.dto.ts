import { IsDateString, IsOptional } from "class-validator";

import { PartialType } from "@nestjs/mapped-types";
import { ApiPropertyOptional } from "@nestjs/swagger";

import { CreateTripDto } from "./create-trip.dto";

// `isArchived` is intentionally not part of this DTO: a trip is closed only
// through POST /summary/trip/:id/close, which enforces roles and settlement.
export class UpdateTripDto extends PartialType(CreateTripDto) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  updatedAt?: string = new Date().toISOString();
}
