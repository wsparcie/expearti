import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

@Injectable()
export class NoteService {
  constructor(private database: DatabaseService) {}

  async create(createDto: CreateNoteDto) {
    return this.database.note.create({ data: createDto as any });
  }

  async findAll() {
    return this.database.note.findMany();
  }

  async findOne(id: number) {
    return this.database.note.findUnique({ where: { id } });
  }

  async update(id: number, updateDto: UpdateNoteDto) {
    return this.database.note.update({ where: { id }, data: updateDto as any });
  }

  async remove(id: number) {
    return this.database.note.delete({ where: { id } });
  }
}
