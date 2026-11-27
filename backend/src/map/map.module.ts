import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { MapService } from './map.service';
import { MapController } from './map.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [MapController],
  providers: [MapService],
})
export class MapModule {}
