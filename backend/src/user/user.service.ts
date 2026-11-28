import { ParticipantSex, Role, User } from "@prisma/client";
import { hash } from "bcrypt";

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { DatabaseService } from "../database/database.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateNotificationSettingsDto } from "./dto/update-notification-settings.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserMetadata, userToMetadata } from "./dto/user-metadata.dto";

@Injectable()
export class UserService {
  constructor(private database: DatabaseService) {}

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
    if (updateUserDto.password != null && updateUserDto.password !== "") {
      updateData.password = await hash(updateUserDto.password, 10);
    }
    const user = await this.database.user.update({
      where: { email },
      data: updateData,
    });
    return userToMetadata(user);
  }

  async archive(email: string): Promise<UserMetadata> {    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser == null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const user = await this.database.user.update({
      where: { email },
      data: { isArchived: true },
    });
    return userToMetadata(user);
  }

  async dearchive(email: string): Promise<UserMetadata> {
    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const user = await this.database.user.update({
      where: { email },
      data: { isArchived: false },
    });
    return userToMetadata(user);
  }

  async remove(email: string): Promise<void> {
    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    await this.database.user.delete({
      where: { email },
    });
  }

  /** GDPR-style portability export: only the caller's own data. */
  async exportMyData(email: string) {
    const user = await this.database.user.findUnique({ where: { email } });
    if (user === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const participantEmail = user.participantId ?? user.email;
    const participant = await this.database.participant.findUnique({
      where: { email: participantEmail },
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

  /**
   * Delete the caller's account. The linked participant row is kept (so shared
   * trips and expenses stay consistent for everyone else) but stripped of PII.
   */
  async deleteMyAccount(email: string): Promise<void> {
    const user = await this.database.user.findUnique({ where: { email } });
    if (user === null) {
      throw new NotFoundException(`User ${email} not found`);
    }
    const participantEmail = user.participantId;
    await this.database.user.delete({ where: { email } });
    if (participantEmail !== null) {
      await this.database.participant.update({
        where: { email: participantEmail },
        data: {
          name: "Deleted",
          surname: "Participant",
          email: null,
          phone: null,
          address: null,
          iban: null,
          dateOfBirth: null,
          placeOfBirth: null,
          note: null,
          sex: ParticipantSex.OTHER,
          isArchived: true,
        },
      });
    }
  }
}
