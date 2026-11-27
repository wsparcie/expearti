import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateMapDto } from './dto/create-map.dto';
import { UpdateMapDto } from './dto/update-map.dto';

@Injectable()
export class MapService {
  constructor(private database: DatabaseService) {}

  async create(createDto: CreateMapDto) {
    return this.database.mapLocation.create({ data: createDto as any });
  }

  async findAll() {
    return this.database.mapLocation.findMany();
  }

  async findOne(id: number) {
    return this.database.mapLocation.findUnique({ where: { id } });
  }

  async update(id: number, updateDto: UpdateMapDto) {
    return this.database.mapLocation.update({ where: { id }, data: updateDto as any });
  }

  async remove(id: number) {
    return this.database.mapLocation.delete({ where: { id } });
  }
}
