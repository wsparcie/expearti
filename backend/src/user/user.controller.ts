import { Role } from "@prisma/client";

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Request,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";

import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles/role.decorator";
import { RoleGuard } from "../auth/roles/role.guard";
import { UpdateNotificationSettingsDto } from "./dto/update-notification-settings.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserMetadata } from "./dto/user-metadata.dto";
import { UserService } from "./user.service";

@ApiTags("users")
@Controller("users")
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get("me")
  @ApiOperation({ summary: "Get the currently authenticated user" })
  @ApiResponse({
    status: 200,
    description: "Current user retrieved successfully",
  })
  @UseGuards(AuthGuard)
  @ApiBearerAuth("access-token")
  async findMe(
    @Request() request: { user: UserMetadata },
  ): Promise<UserMetadata> {
    return this.userService.findOneMetadata(request.user.email);
  }

  @Get("me/export")
  @ApiOperation({ summary: "Export the current user's data as JSON" })
  @ApiResponse({
    status: 200,
    description: "Personal data export for the current user",
  })
  @UseGuards(AuthGuard)
  @ApiBearerAuth("access-token")
  async exportMe(@Request() request: { user: UserMetadata }) {
    return this.userService.exportMyData(request.user.email);
  }

  @Delete("me")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Delete the current user's account" })
  @ApiResponse({
    status: 200,
    description: "Account deleted; shared trips keep an anonymised participant",
  })
  @UseGuards(AuthGuard)
  @ApiBearerAuth("access-token")
  async deleteMe(
    @Request() request: { user: UserMetadata },
  ): Promise<{ message: string }> {
    await this.userService.deleteMyAccount(request.user.email);
    return { message: "Account deleted" };
  }

  @Get("me/notifications")
  @ApiOperation({ summary: "Get the current user's notification settings" })
  @UseGuards(AuthGuard)
  @ApiBearerAuth("access-token")
  async getNotifications(@Request() request: { user: UserMetadata }) {
    return this.userService.getNotificationSettings(request.user.email);
  }

  @Patch("me/notifications")
  @ApiOperation({ summary: "Update the current user's notification settings" })
  @UseGuards(AuthGuard)
  @ApiBearerAuth("access-token")
  async updateNotifications(
    @Request() request: { user: UserMetadata },
    @Body() dto: UpdateNotificationSettingsDto,
  ) {
    return this.userService.updateNotificationSettings(request.user.email, dto);
  }

  @Get()
  @ApiOperation({ summary: "Get all users" })
  @ApiResponse({
    status: 200,
    description: "List of users retrieved successfully",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD)
  @ApiBearerAuth("access-token")
  async findAll(): Promise<UserMetadata[]> {
    return this.userService.findAll();
  }

  @Get(":email")
  @ApiOperation({ summary: "Get user" })
  @ApiParam({ name: "email", description: "User email" })
  @ApiResponse({
    status: 200,
    description: "User retrieved successfully",
  })
  @UseGuards(AuthGuard)
  @ApiBearerAuth("access-token")
  @ApiResponse({
    status: 404,
    description: "User not found",
  })
  async findOne(
    @Param("email") email: string,
    @Request() request: { user: UserMetadata },
  ): Promise<UserMetadata> {
    const isSelf = request.user.email === email;
    if (!isSelf && request.user.role !== Role.ADMIN) {
      throw new NotFoundException("User not found");
    }
    try {
      return await this.userService.findOneMetadata(email);
    } catch {
      throw new NotFoundException("User not found");
    }
  }

  @Patch(":email")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update user" })
  @ApiResponse({
    status: 200,
    description: "User updated successfully",
  })
  @ApiResponse({
    status: 400,
    description: "Bad request",
  })
  @ApiResponse({
    status: 403,
    description: "Forbidden action",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD, Role.USER)
  @ApiBearerAuth("access-token")
  async update(
    @Param("email") email: string,
    @Body() updateUserDto: UpdateUserDto,
    @Request() request: { user: { email: string; role: Role } },
  ): Promise<UserMetadata> {
    return this.userService.update(email, updateUserDto, request.user);
  }

  @Patch(":email/archive")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Archive user" })
  @ApiResponse({
    status: 200,
    description: "User archived successfully",
  })
  @ApiResponse({
    status: 404,
    description: "User not found",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD)
  @ApiBearerAuth("access-token")
  async archive(
    @Param("email") email: string,
    @Request() request: { user: UserMetadata },
  ): Promise<UserMetadata> {
    return this.userService.archive(email, request.user);
  }

  @Patch(":email/dearchive")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Dearchive user" })
  @ApiResponse({
    status: 200,
    description: "User archived successfully",
  })
  @ApiResponse({
    status: 404,
    description: "User not found",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN, Role.TRIPCOORD)
  @ApiBearerAuth("access-token")
  async dearchive(
    @Param("email") email: string,
    @Request() request: { user: UserMetadata },
  ): Promise<UserMetadata> {
    return this.userService.dearchive(email, request.user);
  }

  @Delete(":email")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Delete user" })
  @ApiResponse({
    status: 204,
    description: "User deleted successfully",
  })
  @ApiResponse({
    status: 404,
    description: "User not found",
  })
  @UseGuards(AuthGuard, RoleGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth("access-token")
  async remove(
    @Param("email") email: string,
    @Request() request: { user: UserMetadata },
  ): Promise<void> {
    return this.userService.remove(email, request.user);
  }
}
