import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";

interface ErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
  path: string;
  timestamp: string;
}

/**
 * Consistent error envelope for every route. Client responses never contain a
 * stack trace; unexpected errors are logged server-side with the real client IP
 * but without request bodies or headers (so no secrets leak into logs).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger("Exceptions");

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const body: ErrorBody = {
      statusCode: status,
      message: this.extractMessage(exception),
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    const ip = this.clientIp(request);
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} ${status.toString()} ip=${ip}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        `${request.method} ${request.url} ${status.toString()} ip=${ip}`,
      );
    }

    if (!response.headersSent) {
      response.status(status).json(body);
    }
  }

  private extractMessage(exception: unknown): string | string[] {
    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === "string") {
        return payload;
      }
      if (typeof payload === "object" && payload !== null) {
        const message = (payload as { message?: unknown }).message;
        if (typeof message === "string" || Array.isArray(message)) {
          return message as string | string[];
        }
      }
      return exception.message;
    }
    return "Internal server error";
  }

  private clientIp(request: Request): string {
    const cf = request.headers["cf-connecting-ip"];
    if (typeof cf === "string" && cf.length > 0) {
      return cf;
    }
    const forwarded = request.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.length > 0) {
      return forwarded.split(",")[0]?.trim() ?? "unknown";
    }
    return request.ip ?? "unknown";
  }
}
