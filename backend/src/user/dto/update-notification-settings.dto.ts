import { IsBoolean, IsOptional } from "class-validator";

import { ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateNotificationSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notifyNewExpenses?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notifySettlement?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notifyInvitations?: boolean;
}
