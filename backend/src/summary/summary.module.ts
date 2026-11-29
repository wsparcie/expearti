import { Module } from "@nestjs/common";

import { AuthService } from "../auth/auth.service";
import { OwnershipService } from "../auth/ownership.service";
import { RoleGuard } from "../auth/roles/role.guard";
import { CurrencyModule } from "../currency/currency.module";
import { DatabaseModule } from "../database/database.module";
import { EmailModule } from "../email/email.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { UserModule } from "../user/user.module";
import { SummaryController } from "./summary.controller";
import { SummaryService } from "./summary.service";

@Module({
  controllers: [SummaryController],
  providers: [SummaryService, OwnershipService, AuthService, RoleGuard],
  imports: [
    DatabaseModule,
    EmailModule,
    UserModule,
    CurrencyModule,
    NotificationsModule,
  ],
  exports: [SummaryService],
})
export class SummaryModule {}
