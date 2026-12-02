import { Role } from "@prisma/client";

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Request,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";

import { Roles } from "../auth/roles/role.decorator";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { AiSuggestionsService } from "./ai-suggestions.service";
import { CreateRecommendationDto } from "./dto/create-recommendation.dto";
import { SuggestRecommendationDto } from "./dto/suggest-recommendation.dto";
import { UpdateRecommendationDto } from "./dto/update-recommendation.dto";
import { RecommendationService } from "./recommendation.service";

@Controller("recommendation")
export class RecommendationController {
  constructor(
    private readonly recommendationService: RecommendationService,
    private readonly aiSuggestions: AiSuggestionsService,
  ) {}

  @Post("suggest")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async suggest(
    @Body() dto: SuggestRecommendationDto,
    @Request() request: { user: UserMetadata },
  ) {
    return this.aiSuggestions.suggest(request.user, dto.tripId, dto.type);
  }

  @Post()
  @Roles(Role.ADMIN)
  async create(@Body() createRecommendationDto: CreateRecommendationDto) {
    return this.recommendationService.create(createRecommendationDto);
  }

  @Get()
  async findAll() {
    return this.recommendationService.findAll();
  }

  @Get(":id")
  async findOne(@Param("id") id: string) {
    return this.recommendationService.findOne(+id);
  }

  @Patch(":id")
  @Roles(Role.ADMIN)
  async update(
    @Param("id") id: string,
    @Body() updateRecommendationDto: UpdateRecommendationDto,
  ) {
    return this.recommendationService.update(+id, updateRecommendationDto);
  }

  @Delete(":id")
  @Roles(Role.ADMIN)
  async remove(@Param("id") id: string) {
    return this.recommendationService.remove(+id);
  }
}
