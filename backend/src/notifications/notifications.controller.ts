import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { Public } from "../auth/public.decorator";
import { NotificationsService } from "./notifications.service";

@ApiTags("notifications")
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Public()
  @Get("unsubscribe")
  @ApiOperation({ summary: "Unsubscribe from a notification type (email link)" })
  @ApiResponse({ status: 200, description: "Unsubscribed" })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  async unsubscribe(
    @Query("token") token: string,
  ): Promise<{ message: string }> {
    await this.notificationsService.unsubscribe(token);
    return { message: "You have been unsubscribed." };
  }
}
