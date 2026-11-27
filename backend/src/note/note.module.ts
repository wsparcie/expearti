import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { NoteService } from './note.service';
import { NoteController } from './note.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [NoteController],
  providers: [NoteService],
})
export class NoteModule {}
