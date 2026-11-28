import { Queue } from "bullmq";

import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";

import { TripSummaryData } from "../summary/dto/summary-create.dto";

export interface EmailJobData {
  to: string;
  recipientName: string;
  tripSummary: TripSummaryData;
  unsubscribeUrl?: string;
}

export interface BulkEmailJobData {
  emails: EmailJobData[];
  tripId: number;
  tripTitle: string;
}

export interface AuthEmailJobData {
  to: string;
  subject: string;
  text: string;
}

@Injectable()
export class EmailQueueService {
  constructor(
    @InjectQueue("email-notifications")
    private emailQueue: Queue,
  ) {}

  async addTripSummaryEmailsJob(jobData: BulkEmailJobData) {
    const jobs = jobData.emails.map((email, index) => ({
      name: "send-trip-summary",
      data: email,
      opts: {
        attempts: 3,
        delay: index * 1000,
        backoff: {
          type: "exponential",
          delay: 1000,
        },
        // Keep Redis tidy: finished jobs are pruned by age and count.
        removeOnComplete: { age: 86_400, count: 1000 },
        removeOnFail: { age: 604_800, count: 5000 },
      },
    }));
    await this.emailQueue.addBulk(jobs);
  }

  async addAuthEmailJob(data: AuthEmailJobData): Promise<void> {
    await this.emailQueue.add("send-auth-email", data, {
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: { age: 86_400, count: 1000 },
      removeOnFail: { age: 604_800, count: 5000 },
    });
  }
}
