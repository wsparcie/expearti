import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Request,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../auth/public.decorator";
import type { UserMetadata } from "../user/dto/user-metadata.dto";
import { CreateInvitationDto } from "./dto/create-invitation.dto";
import { InvitationService } from "./invitation.service";

@ApiTags("invitations")
@Controller()
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get("invitations/:token")
  @ApiOperation({ summary: "Preview a trip invitation" })
  @ApiResponse({ status: 200, description: "Invitation details" })
  @ApiResponse({ status: 400, description: "Invalid, used or expired invitation" })
  async preview(@Param("token") token: string) {
    return this.invitationService.preview(token);
  }

  @Post("invitations/:token/accept")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Accept a trip invitation" })
  @ApiBearerAuth("access-token")
  async accept(
    @Param("token") token: string,
    @Request() request: { user: UserMetadata },
  ): Promise<{ tripId: number }> {
    return this.invitationService.accept(token, request.user);
  }

  @Post("invitations/:token/decline")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Decline a trip invitation" })
  @ApiBearerAuth("access-token")
  async decline(
    @Param("token") token: string,
    @Request() request: { user: UserMetadata },
  ): Promise<{ message: string }> {
    await this.invitationService.decline(token, request.user);
    return { message: "Invitation declined" };
  }

  @Post("trip/:id/invitations")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create an invitation or invite link for a trip" })
  @ApiBearerAuth("access-token")
  async create(
    @Param("id", ParseIntPipe) id: number,
    @Request() request: { user: UserMetadata },
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationService.create(id, request.user, dto);
  }

  @Get("trip/:id/invitations")
  @ApiOperation({ summary: "List a trip's invitations" })
  @ApiBearerAuth("access-token")
  async list(
    @Param("id", ParseIntPipe) id: number,
    @Request() request: { user: UserMetadata },
  ) {
    return this.invitationService.list(id, request.user);
  }

  @Delete("trip/:id/invitations/:invitationId")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Revoke an invitation" })
  @ApiBearerAuth("access-token")
  async revoke(
    @Param("id", ParseIntPipe) id: number,
    @Param("invitationId") invitationId: string,
    @Request() request: { user: UserMetadata },
  ): Promise<{ message: string }> {
    await this.invitationService.revoke(id, invitationId, request.user);
    return { message: "Invitation revoked" };
  }
}
