import type { Request as ExpressRequest, Response } from "express";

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

import { AuthService } from "./auth.service";
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  parseCookie,
  setAuthCookies,
  tokenFromRequest,
} from "./cookies";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { LoginDto } from "./dto/login.dto";
import { RefreshDto } from "./dto/refresh.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { ResponseDto } from "./dto/response.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";
import { Public } from "./public.decorator";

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
    @Request() request: ExpressRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ResponseDto> {
    const tokens = await this.authService.signIn(
      loginDto.email,
      loginDto.password,
      request.ip,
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
    description: "Account created; a verification email has been queued",
  })
  @ApiResponse({
    status: 400,
    description: "Invalid data or validation failed",
  })
  @ApiResponse({
    status: 409,
    description: "Account already exists",
  })
  async signUp(@Body() registerDto: RegisterDto): Promise<{ message: string }> {
    return this.authService.signUp(
      registerDto.email,
      registerDto.username,
      registerDto.password,
      registerDto.note,
    );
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
  async logout(
    @Request() request: ExpressRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ message: string }> {
    await this.authService.revokeSession(
      tokenFromRequest(request),
      parseCookie(request.headers.cookie, REFRESH_COOKIE),
      request.ip,
    );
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

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("resend-verification")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Resend the verification email for an account" })
  @ApiResponse({ status: 200, description: "Verification email queued" })
  async resendVerification(
    @Body() forgotPasswordDto: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    await this.authService.resendVerification(forgotPasswordDto.email);
    return {
      message: "If the account exists, a verification email has been sent.",
    };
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
