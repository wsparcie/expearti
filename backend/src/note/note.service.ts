import { Prisma, Role } from "@prisma/client";

import { Injectable, NotFoundException } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseService } from "../database/database.service";
import { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateNoteDto } from "./dto/create-note.dto";
import { UpdateNoteDto } from "./dto/update-note.dto";

@Injectable()
export class NoteService {
  constructor(
    private database: DatabaseService,
    private ownership: OwnershipService,
  ) {}

  private isPrivileged(user: UserMetadata): boolean {
    return user.role === Role.ADMIN || user.role === Role.TRIPCOORD;
  }

  private accessibleWhere(user: UserMetadata): Prisma.NoteWhereInput {
    if (this.isPrivileged(user)) {
      return {};
    }
    return {
      OR: [
        { createdBy: user.email },
        {
          trip: {
            participants: { some: { user: { some: { email: user.email } } } },
          },
        },
      ],
    };
  }

  async create(createDto: CreateNoteDto, user: UserMetadata) {
    if (createDto.tripId !== undefined) {
      await this.ownership.assertTripMember(user, createDto.tripId);
    }
    return this.database.note.create({
      data: {
        title: createDto.title,
        content: createDto.content,
        tripId: createDto.tripId,
        createdBy: user.email,
      },
    });
  }

  async findAll(user: UserMetadata) {
    return this.database.note.findMany({
      where: this.accessibleWhere(user),
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: number, user: UserMetadata) {
    const note = await this.database.note.findFirst({
      where: { id, ...this.accessibleWhere(user) },
    });
    if (note === null) {
      throw new NotFoundException(`Note with ID ${id.toString()} not found`);
    }
    return note;
  }

  async update(id: number, updateDto: UpdateNoteDto, user: UserMetadata) {
    const note = await this.findOne(id, user);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: note.createdBy,
      tripId: note.tripId,
    });
    if (updateDto.tripId !== undefined) {
      await this.ownership.assertTripMember(user, updateDto.tripId);
    }
    return this.database.note.update({
      where: { id },
      data: {
        title: updateDto.title,
        content: updateDto.content,
        tripId: updateDto.tripId,
      },
    });
  }

  async remove(id: number, user: UserMetadata) {
    const note = await this.findOne(id, user);
    await this.ownership.assertCanModifyRecord(user, {
      createdBy: note.createdBy,
      tripId: note.tripId,
    });
    return this.database.note.delete({ where: { id } });
  }
}
