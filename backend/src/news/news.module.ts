import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { NewsService } from './news.service';
import { NewsController } from './news.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [NewsController],
  providers: [NewsService],
})
export class NewsModule {}
