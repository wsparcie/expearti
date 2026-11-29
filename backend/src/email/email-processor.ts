import { Job } from "bullmq";

import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";

import {
  AuthEmailJobData,
  EmailJobData,
} from "./email-queue.service";
import { EmailService } from "./email.service";

@Processor("email-notifications")
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly emailService: EmailService) {
    super();
  }

  async process(job: Job<EmailJobData | AuthEmailJobData>): Promise<void> {
    if (job.name === "send-auth-email") {
      const { to, subject, text } = job.data as AuthEmailJobData;
      await this.emailService.sendEmail({ to, subject, text });
      return;
    }

    const { to, recipientName, tripSummary, unsubscribeUrl } =
      job.data as EmailJobData;
    try {
      await this.emailService.sendTripSummaryEmail(
        to,
        recipientName,
        tripSummary,
        unsubscribeUrl,
      );
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}:`, error);
      throw error;
    }
  }

  @OnWorkerEvent("failed")
  onFailed(job: Job<EmailJobData | AuthEmailJobData>, error: Error) {
    const to = (job.data as { to?: string }).to ?? "unknown";
    this.logger.error(`Email job failed for ${to}:`, error.message);
  }
}
