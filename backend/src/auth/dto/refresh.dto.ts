import { IsOptional, IsString } from "class-validator";

import { ApiPropertyOptional } from "@nestjs/swagger";

export class RefreshDto {
  @ApiPropertyOptional({
    description: "Refresh token; falls back to the refresh_token cookie",
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
