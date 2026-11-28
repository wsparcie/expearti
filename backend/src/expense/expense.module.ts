import { Module } from "@nestjs/common";

import { AuthService } from "../auth/auth.service";
import { OwnershipService } from "../auth/ownership.service";
import { RoleGuard } from "../auth/roles/role.guard";
import { CurrencyModule } from "../currency/currency.module";
import { DatabaseModule } from "../database/database.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { UserModule } from "../user/user.module";
import { ExpenseController } from "./expense.controller";
import { ExpenseService } from "./expense.service";

@Module({
  controllers: [ExpenseController],
  providers: [ExpenseService, OwnershipService, AuthService, RoleGuard],
  imports: [
    DatabaseModule,
    UserModule,
    CurrencyModule,
    NotificationsModule,
  ],
})
export class ExpenseModule {}
