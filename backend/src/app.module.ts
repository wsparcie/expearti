import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerModule } from "@nestjs/throttler";

import { ActivityModule } from "./activity/activity.module";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { CalendarModule } from "./calendar/calendar.module";
import { HealthService } from "./common/health.service";
import { RealIpThrottlerGuard } from "./common/throttler.guard";
import { CurrencyModule } from "./currency/currency.module";
import { DatabaseModule } from "./database/database.module";
import { EmailModule } from "./email/email.module";
import { ExpenseModule } from "./expense/expense.module";
import { InvitationModule } from "./invitation/invitation.module";
import { MapModule } from "./map/map.module";
import { NewsModule } from "./news/news.module";
import { NoteModule } from "./note/note.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { ParticipantModule } from "./participant/participant.module";
import { PaymentModule } from "./payment/payment.module";
import { RecommendationModule } from "./recommendation/recommendation.module";
import { SummaryModule } from "./summary/summary.module";
import { TripModule } from "./trip/trip.module";
import { UserModule } from "./user/user.module";

@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? "localhost",
        port: Number.parseInt(process.env.REDIS_PORT ?? "6379", 10),
      },
    }),
    BullModule.registerQueue({
      name: "email-notifications",
    }),
    ThrottlerModule.forRoot([
      {
        name: "default",
        ttl: 60_000,
        limit: 100,
      },
    ]),
    DatabaseModule,
    CurrencyModule,
    AuditModule,
    ParticipantModule,
    TripModule,
    ExpenseModule,
    ActivityModule,
    AuthModule,
    UserModule,
    PaymentModule,
    EmailModule,
    SummaryModule,
    NoteModule,
    NewsModule,
    MapModule,
    CalendarModule,
    RecommendationModule,
    InvitationModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    HealthService,
    {
      provide: APP_GUARD,
      useClass: RealIpThrottlerGuard,
    },
  ],
})
export class AppModule {}
