import { Prisma } from "@prisma/client";

import { Injectable, Logger } from "@nestjs/common";

import { DatabaseService } from "../database/database.service";

export interface AuditEvent {
  action: string;
  actor?: string | null;
  target?: string | null;
  ip?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Writes structured security events (who did what, to what) so that logins,
 * admin actions and destructive operations leave an auditable trail. Writes
 * never throw: a failed audit write must not break the request.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly database: DatabaseService) {}

  async record(event: AuditEvent): Promise<void> {
    try {
      await this.database.auditLog.create({
        data: {
          action: event.action,
          actor: event.actor ?? null,
          target: event.target ?? null,
          ip: event.ip ?? null,
          metadata: event.metadata,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit log for "${event.action}"`,
        error as Error,
      );
    }
  }
}
