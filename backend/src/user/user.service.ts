import { Role, User } from "@prisma/client";
import { hash } from "bcrypt";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { AuditService } from "../audit/audit.service";
import { DatabaseService } from "../database/database.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateNotificationSettingsDto } from "./dto/update-notification-settings.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserMetadata, userToMetadata } from "./dto/user-metadata.dto";

@Injectable()
export class UserService {
  constructor(
    private database: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<UserMetadata> {
    const user = await this.database.user.create({
      data: {
        email: createUserDto.email,
        username: createUserDto.username,
        password: await hash(createUserDto.password, 10),
        role: Role.USER,
        note: createUserDto.note,
      },
    });
    return userToMetadata(user);
  }

  async findAll(): Promise<UserMetadata[]> {
    const users = await this.database.user.findMany({
      where: { isArchived: false },
    });
    return users.map((user) => userToMetadata(user));
  }

  async findOne(email: string): Promise<User> {
    const user = await this.database.user.findUnique({
      where: { email },
    });
    if (user == null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    return user;
  }

  async findOneMetadata(email: string): Promise<UserMetadata> {
    const user = await this.database.user.findUnique({
      where: { email },
    });
    if (user == null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    return userToMetadata(user);
  }

  async getNotificationSettings(email: string) {
    const user = await this.database.user.findUnique({ where: { email } });
    if (user === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    return {
      notifyNewExpenses: user.notifyNewExpenses,
      notifySettlement: user.notifySettlement,
      notifyInvitations: user.notifyInvitations,
    };
  }

  async updateNotificationSettings(
    email: string,
    dto: UpdateNotificationSettingsDto,
  ) {
    await this.getNotificationSettings(email);
    const user = await this.database.user.update({
      where: { email },
      data: {
        notifyNewExpenses: dto.notifyNewExpenses,
        notifySettlement: dto.notifySettlement,
        notifyInvitations: dto.notifyInvitations,
      },
    });
    return {
      notifyNewExpenses: user.notifyNewExpenses,
      notifySettlement: user.notifySettlement,
      notifyInvitations: user.notifyInvitations,
    };
  }

  async recordSuccessfulLogin(email: string): Promise<void> {
    await this.database.user.update({
      where: { email },
      data: {
        lastLogin: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });
  }

  async setFailedLoginAttempts(email: string, attempts: number): Promise<void> {
    await this.database.user.update({
      where: { email },
      data: { failedLoginAttempts: attempts },
    });
  }

  async lockAccount(email: string, until: Date): Promise<void> {
    await this.database.user.update({
      where: { email },
      data: { failedLoginAttempts: 0, lockedUntil: until },
    });
  }

  async bumpTokenVersion(email: string): Promise<void> {
    await this.database.user.update({
      where: { email },
      data: { tokenVersion: { increment: 1 } },
    });
  }

  async update(
    email: string,
    updateUserDto: UpdateUserDto,
    currentUser: { email: string; role: Role },
  ): Promise<UserMetadata> {
    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser == null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const isAdmin = currentUser.role === Role.ADMIN;
    if (!isAdmin && currentUser.email !== email) {
      throw new ForbiddenException(
        "Admin rights required to update other users.",
      );
    }
    const updateData: Partial<UpdateUserDto & { password?: string }> =
      Object.assign({}, updateUserDto);
    if (!isAdmin) {
      // Archive state is admin-controlled. Drop it from self-service updates so
      // a user cannot un-archive (or archive) an account through this route;
      // admins/coordinators manage it via the dedicated archive endpoints.
      delete updateData.isArchived;
    }
    if (updateUserDto.password != null && updateUserDto.password !== "") {
      updateData.password = await hash(updateUserDto.password, 10);
    }
    const user = await this.database.user.update({
      where: { email },
      data: updateData,
    });
    await this.audit.record({
      action: "user.updated",
      actor: currentUser.email,
      target: email,
      metadata: { fields: Object.keys(updateUserDto) },
    });
    return userToMetadata(user);
  }

  async archive(
    email: string,
    actor: { email: string; role: Role },
  ): Promise<UserMetadata> {
    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser == null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    if (existingUser.role === Role.ADMIN && actor.role !== Role.ADMIN) {
      throw new ForbiddenException(
        "Only administrators can archive administrator accounts",
      );
    }
    const user = await this.database.user.update({
      where: { email },
      data: { isArchived: true },
    });
    await this.audit.record({
      action: "user.archived",
      actor: actor.email,
      target: email,
    });
    return userToMetadata(user);
  }

  async dearchive(
    email: string,
    actor: { email: string; role: Role },
  ): Promise<UserMetadata> {
    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    if (existingUser.role === Role.ADMIN && actor.role !== Role.ADMIN) {
      throw new ForbiddenException(
        "Only administrators can reactivate administrator accounts",
      );
    }
    const user = await this.database.user.update({
      where: { email },
      data: { isArchived: false },
    });
    await this.audit.record({
      action: "user.dearchived",
      actor: actor.email,
      target: email,
    });
    return userToMetadata(user);
  }

  async remove(email: string, actor?: { email: string }): Promise<void> {
    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    await this.database.user.delete({
      where: { email },
    });
    await this.audit.record({
      action: "user.deleted",
      actor: actor?.email ?? null,
      target: email,
    });
  }

  async exportMyData(email: string) {
    const user = await this.database.user.findUnique({ where: { email } });
    if (user === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const participant =
      user.participantId === null
        ? null
        : await this.database.participant.findUnique({
            where: { id: user.participantId },
          });

    const trips =
      participant === null
        ? []
        : await this.database.trip.findMany({
            where: { participants: { some: { id: participant.id } } },
            select: {
              id: true,
              title: true,
              destination: true,
              category: true,
              budget: true,
              startDate: true,
              endDate: true,
            },
          });
    const expenses =
      participant === null
        ? []
        : await this.database.expense.findMany({
            where: { participantId: participant.id },
          });
    const payments =
      participant === null
        ? []
        : await this.database.payment.findMany({
            where: { participantId: participant.id },
          });

    return {
      exportedAt: new Date().toISOString(),
      account: userToMetadata(user),
      participant,
      trips,
      expenses,
      payments,
    };
  }

  async deleteMyAccount(email: string): Promise<void> {
    const user = await this.database.user.findUnique({ where: { email } });
    if (user === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const { participantId } = user;
    await this.database.user.delete({ where: { email } });
    if (participantId !== null) {
      await this.database.participant.update({
        where: { id: participantId },
        data: {
          name: "Deleted",
          note: null,
          isArchived: true,
        },
      });
    }
  }
}
