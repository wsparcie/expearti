import { Module } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseModule } from "../database/database.module";
import { CalendarController } from "./calendar.controller";
import { CalendarService } from "./calendar.service";

@Module({
  imports: [DatabaseModule],
  controllers: [CalendarController],
  providers: [CalendarService, OwnershipService],
})
export class CalendarModule {}
