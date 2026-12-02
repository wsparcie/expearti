import { Injectable } from "@nestjs/common";

import { DatabaseService } from "../database/database.service";
import { CreateRecommendationDto } from "./dto/create-recommendation.dto";
import { UpdateRecommendationDto } from "./dto/update-recommendation.dto";

@Injectable()
export class RecommendationService {
  constructor(private database: DatabaseService) {}

  async create(createDto: CreateRecommendationDto) {
    return this.database.recommendation.create({ data: createDto as any });
  }

  async findAll() {
    return this.database.recommendation.findMany();
  }

  async findOne(id: number) {
    return this.database.recommendation.findUnique({ where: { id } });
  }

  async update(id: number, updateDto: UpdateRecommendationDto) {
    return this.database.recommendation.update({
      where: { id },
      data: updateDto as any,
    });
  }

  async remove(id: number) {
    return this.database.recommendation.delete({ where: { id } });
  }
}
