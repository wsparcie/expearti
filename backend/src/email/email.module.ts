import { BullModule } from "@nestjs/bullmq";
import { Global, Module } from "@nestjs/common";

import { EmailProcessor } from "./email-processor";
import { EmailQueueService } from "./email-queue.service";
import { EmailService } from "./email.service";

@Global()
@Module({
  imports: [BullModule.registerQueue({ name: "email-notifications" })],
  providers: [EmailService, EmailQueueService, EmailProcessor],
  exports: [EmailService, EmailQueueService, EmailProcessor],
})
export class EmailModule {}
