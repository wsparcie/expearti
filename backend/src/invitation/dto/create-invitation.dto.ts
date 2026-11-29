import { ParticipantRole } from "@prisma/client";
import {
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
} from "class-validator";

import { ApiPropertyOptional } from "@nestjs/swagger";

export class CreateInvitationDto {
  @ApiPropertyOptional({ enum: ParticipantRole })
  @IsOptional()
  @IsEnum(ParticipantRole)
  role?: ParticipantRole;

  @ApiPropertyOptional({ default: 7, minimum: 1, maximum: 30 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number;
}
