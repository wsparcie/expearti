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

import type { UserMetadata } from "../user/dto/user-metadata.dto";
import { CalendarService } from "./calendar.service";
import { CreateCalendarDto } from "./dto/create-calendar.dto";
import { UpdateCalendarDto } from "./dto/update-calendar.dto";

@Controller("calendar")
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Post()
  async create(
    @Request() request: { user: UserMetadata },
    @Body() createCalendarDto: CreateCalendarDto,
  ) {
    return this.calendarService.create(createCalendarDto, request.user);
  }

  @Get()
  async findAll(@Request() request: { user: UserMetadata }) {
    return this.calendarService.findAll(request.user);
  }

  @Get(":id")
  async findOne(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
  ) {
    return this.calendarService.findOne(Number(id), request.user);
  }

  @Patch(":id")
  async update(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
    @Body() updateCalendarDto: UpdateCalendarDto,
  ) {
    return this.calendarService.update(
      Number(id),
      updateCalendarDto,
      request.user,
    );
  }

  @Delete(":id")
  async remove(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
  ) {
    return this.calendarService.remove(Number(id), request.user);
  }
}
