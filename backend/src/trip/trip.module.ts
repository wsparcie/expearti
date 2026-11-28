import { Module } from "@nestjs/common";

import { AuthService } from "../auth/auth.service";
import { OwnershipService } from "../auth/ownership.service";
import { RoleGuard } from "../auth/roles/role.guard";
import { DatabaseModule } from "../database/database.module";
import { UserModule } from "../user/user.module";
import { TripController } from "./trip.controller";
import { TripService } from "./trip.service";

@Module({
  controllers: [TripController],
  providers: [TripService, OwnershipService, AuthService, RoleGuard],
  imports: [DatabaseModule, UserModule],
})
export class TripModule {}
