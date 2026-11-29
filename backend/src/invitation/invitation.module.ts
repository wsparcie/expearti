import { Module } from "@nestjs/common";

import { OwnershipService } from "../auth/ownership.service";
import { DatabaseModule } from "../database/database.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { InvitationController } from "./invitation.controller";
import { InvitationService } from "./invitation.service";

@Module({
  imports: [DatabaseModule, NotificationsModule],
  controllers: [InvitationController],
  providers: [InvitationService, OwnershipService],
})
export class InvitationModule {}
