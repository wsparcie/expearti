import { Type } from "class-transformer";
import { IsIn, IsInt, Min } from "class-validator";

import { ApiProperty } from "@nestjs/swagger";

export const SUGGESTION_TYPES = ["place", "food", "event", "other"] as const;
export type SuggestionType = (typeof SUGGESTION_TYPES)[number];

export class SuggestRecommendationDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tripId: number;

  @ApiProperty({ enum: SUGGESTION_TYPES })
  @IsIn(SUGGESTION_TYPES)
  type: SuggestionType;
}
