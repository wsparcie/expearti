import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateCalendarDto } from './dto/create-calendar.dto';
import { UpdateCalendarDto } from './dto/update-calendar.dto';

@Injectable()
export class CalendarService {
  constructor(private database: DatabaseService) {}

  async create(createDto: CreateCalendarDto) {
    return this.database.calendarEvent.create({ data: createDto as any });
  }

  async findAll() {
    return this.database.calendarEvent.findMany();
  }

  async findOne(id: number) {
    return this.database.calendarEvent.findUnique({ where: { id } });
  }

  async update(id: number, updateDto: UpdateCalendarDto) {
    return this.database.calendarEvent.update({ where: { id }, data: updateDto as any });
  }

  async remove(id: number) {
    return this.database.calendarEvent.delete({ where: { id } });
  }
}
