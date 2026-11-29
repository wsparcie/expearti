import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";

import { DatabaseModule } from "../database/database.module";
import { EmailModule } from "../email/email.module";
import { UserModule } from "../user/user.module";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";
import { RoleGuard } from "./roles/role.guard";

function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret !== undefined && secret !== "") {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  return "dev-secret-do-not-use-in-production";
}

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthGuard,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RoleGuard,
    },
  ],
  imports: [
    DatabaseModule,
    UserModule,
    EmailModule,
    JwtModule.register({
      global: true,
      secret: resolveJwtSecret(),
    }),
  ],
  exports: [AuthService],
})
export class AuthModule {}
