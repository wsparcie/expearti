import { Role } from "@prisma/client";

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from "@nestjs/common";

import { Roles } from "../auth/roles/role.decorator";
import { CreateRecommendationDto } from "./dto/create-recommendation.dto";
import { UpdateRecommendationDto } from "./dto/update-recommendation.dto";
import { RecommendationService } from "./recommendation.service";

@Controller("recommendation")
export class RecommendationController {
  constructor(private readonly recommendationService: RecommendationService) {}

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
