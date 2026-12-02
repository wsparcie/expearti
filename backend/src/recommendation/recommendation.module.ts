import { Module } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseModule } from "../database/database.module";
import { AiSuggestionsService } from "./ai-suggestions.service";
import { RecommendationController } from "./recommendation.controller";
import { RecommendationService } from "./recommendation.service";

@Module({
  imports: [DatabaseModule],
  controllers: [RecommendationController],
  providers: [RecommendationService, AiSuggestionsService, OwnershipService],
})
export class RecommendationModule {}
