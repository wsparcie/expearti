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
import { CreateNoteDto } from "./dto/create-note.dto";
import { UpdateNoteDto } from "./dto/update-note.dto";
import { NoteService } from "./note.service";

@Controller("note")
export class NoteController {
  constructor(private readonly noteService: NoteService) {}

  @Post()
  async create(
    @Request() request: { user: UserMetadata },
    @Body() createNoteDto: CreateNoteDto,
  ) {
    return this.noteService.create(createNoteDto, request.user);
  }

  @Get()
  async findAll(@Request() request: { user: UserMetadata }) {
    return this.noteService.findAll(request.user);
  }

  @Get(":id")
  async findOne(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
  ) {
    return this.noteService.findOne(Number(id), request.user);
  }

  @Patch(":id")
  async update(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
    @Body() updateNoteDto: UpdateNoteDto,
  ) {
    return this.noteService.update(Number(id), updateNoteDto, request.user);
  }

  @Delete(":id")
  async remove(
    @Request() request: { user: UserMetadata },
    @Param("id") id: string,
  ) {
    return this.noteService.remove(Number(id), request.user);
  }
}
