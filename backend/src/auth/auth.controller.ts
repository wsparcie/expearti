import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";

import type { UserMetadata } from "../user/dto/user-metadata.dto";
import { Public } from "./public.decorator";
import { AuthService } from "./auth.service";
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  parseCookie,
  setAuthCookies,
} from "./cookies";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { LoginDto } from "./dto/login.dto";
import { RefreshDto } from "./dto/refresh.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { ResponseDto } from "./dto/response.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Log in with an existing account",
  })
  @ApiResponse({
    status: 200,
    description: "Logged in successfully",
  })
  @ApiResponse({
    status: 401,
    description: "Invalid credentials or account deactivated",
  })
  async signIn(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseDto> {
    const tokens = await this.authService.signIn(
      loginDto.email,
      loginDto.password,
    );
    setAuthCookies(response, tokens);
    return tokens;
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Create a new account",
  })
  @ApiResponse({
    status: 201,
    description: "Account created successfully",
  })
  @ApiResponse({
    status: 400,
    description: "Invalid data or validation failed",
  })
  @ApiResponse({
    status: 409,
    description: "Account already exists",
  })
  async signUp(
    @Body() registerDto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseDto> {
    const tokens = await this.authService.signUp(
      registerDto.email,
      registerDto.username,
      registerDto.password,
      registerDto.note,
    );
    setAuthCookies(response, tokens);
    return tokens;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Refresh an access token using a refresh token",
  })
  @ApiResponse({
    status: 200,
    description: "New token pair issued",
  })
  @ApiResponse({
    status: 401,
    description: "Invalid or expired refresh token",
  })
  async refresh(
    @Body() refreshDto: RefreshDto,
    @Request() request: { headers: { cookie?: string } },
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseDto> {
    const refreshToken =
      refreshDto.refreshToken ??
      parseCookie(request.headers.cookie, REFRESH_COOKIE);
    if (refreshToken === undefined || refreshToken === "") {
      throw new UnauthorizedException("Missing refresh token");
    }
    const tokens = await this.authService.refresh(refreshToken);
    setAuthCookies(response, tokens);
    return tokens;
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Clear the session cookies" })
  @ApiResponse({ status: 200, description: "Logged out" })
  logout(@Res({ passthrough: true }) response: Response): { message: string } {
    clearAuthCookies(response);
    return { message: "Logged out" };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Verify an email address with a token" })
  @ApiResponse({ status: 200, description: "Email verified" })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  async verifyEmail(
    @Body() verifyEmailDto: VerifyEmailDto,
  ): Promise<{ message: string }> {
    await this.authService.verifyEmail(verifyEmailDto.token);
    return { message: "Email verified" };
  }

  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Resend the verification email to the current user" })
  @ApiResponse({ status: 200, description: "Verification email queued" })
  async resendVerification(
    @Request() request: { user: UserMetadata },
  ): Promise<{ message: string }> {
    await this.authService.sendEmailVerification(request.user.email);
    return { message: "Verification email sent" };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Request a password reset email" })
  @ApiResponse({
    status: 200,
    description: "If the account exists, a reset email has been sent",
  })
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    await this.authService.requestPasswordReset(forgotPasswordDto.email);
    return { message: "If the account exists, a reset email has been sent." };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reset a password with a token" })
  @ApiResponse({ status: 200, description: "Password reset" })
  @ApiResponse({ status: 400, description: "Invalid or expired token" })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
  ): Promise<{ message: string }> {
    await this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.password,
    );
    return { message: "Password reset" };
  }
}
