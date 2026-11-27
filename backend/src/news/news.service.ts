import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateNewsDto } from './dto/create-news.dto';
import { UpdateNewsDto } from './dto/update-news.dto';

@Injectable()
export class NewsService {
  constructor(private database: DatabaseService) {}

  async create(createDto: CreateNewsDto) {
    return this.database.news.create({ data: createDto as any });
  }

  async findAll() {
    return this.database.news.findMany();
  }

  async findOne(id: number) {
    return this.database.news.findUnique({ where: { id } });
  }

  async update(id: number, updateDto: UpdateNewsDto) {
    return this.database.news.update({ where: { id }, data: updateDto as any });
  }

  async remove(id: number) {
    return this.database.news.delete({ where: { id } });
  }
}
