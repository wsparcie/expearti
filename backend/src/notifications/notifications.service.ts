import { BadRequestException, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

import { DatabaseService } from "../database/database.service";

export type NotificationType = "newExpenses" | "settlement" | "invitations";

interface UnsubscribePayload {
  email: string;
  type: NotificationType;
  purpose: "unsubscribe";
}

const FIELDS = {
  newExpenses: "notifyNewExpenses",
  settlement: "notifySettlement",
  invitations: "notifyInvitations",
} as const;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  async shouldNotify(
    email: string,
    type: NotificationType,
  ): Promise<boolean> {
    const user = await this.database.user.findUnique({ where: { email } });
    if (user === null) {
      return true;
    }
    return user[FIELDS[type]];
  }

  async createUnsubscribeToken(
    email: string,
    type: NotificationType,
  ): Promise<string> {
    return this.jwt.signAsync(
      { email, type, purpose: "unsubscribe" } satisfies UnsubscribePayload,
      { expiresIn: "30d" },
    );
  }

  async buildUnsubscribeUrl(
    email: string,
    type: NotificationType,
  ): Promise<string> {
    const token = await this.createUnsubscribeToken(email, type);
    const base =
      process.env.API_PUBLIC_URL ??
      process.env.APP_URL ??
      "http://localhost:5001";
    return `${base}/notifications/unsubscribe?token=${token}`;
  }

  async unsubscribe(token: string): Promise<void> {
    let payload: UnsubscribePayload;
    try {
      payload = await this.jwt.verifyAsync<UnsubscribePayload>(token);
    } catch {
      throw new BadRequestException("Invalid or expired token");
    }
    if (
      payload.purpose !== "unsubscribe" ||
      !Object.prototype.hasOwnProperty.call(FIELDS, payload.type)
    ) {
      throw new BadRequestException("Invalid token");
    }

    const field = FIELDS[payload.type];
    const data =
      field === "notifyNewExpenses"
        ? { notifyNewExpenses: false }
        : field === "notifySettlement"
          ? { notifySettlement: false }
          : { notifyInvitations: false };

    try {
      await this.database.user.update({
        where: { email: payload.email },
        data,
      });
    } catch {
      throw new BadRequestException("Invalid token");
    }
  }
}
