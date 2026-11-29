import { Module } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseModule } from "../database/database.module";
import { NoteController } from "./note.controller";
import { NoteService } from "./note.service";

@Module({
  imports: [DatabaseModule],
  controllers: [NoteController],
  providers: [NoteService, OwnershipService],
})
export class NoteModule {}
