import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger } from "@nestjs/common";
import { Queue } from "bullmq";

import { DatabaseService } from "../database/database.service";

export interface HealthResult {
  status: "ok" | "error";
  checks: { database: boolean; redis: boolean };
  timestamp: string;
  uptime: number;
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly database: DatabaseService,
    @InjectQueue("email-notifications") private readonly queue: Queue,
  ) {}

  async check(): Promise<HealthResult> {
    const checks = { database: false, redis: false };

    try {
      await this.database.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch (error) {
      this.logger.error("Database health check failed", error as Error);
    }

    try {
      const client = (await this.queue.client) as unknown as {
        ping: () => Promise<string>;
      };
      await client.ping();
      checks.redis = true;
    } catch (error) {
      this.logger.error("Redis health check failed", error as Error);
    }

    return {
      status: checks.database && checks.redis ? "ok" : "error",
      checks,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }
}
