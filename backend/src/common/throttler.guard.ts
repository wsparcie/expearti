import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";

/**
 * Rate-limit keyed on the real client IP. Behind Cloudflare the origin sees the
 * edge IP, so prefer CF-Connecting-IP, then the first X-Forwarded-For hop, then
 * the socket address.
 */
@Injectable()
export class RealIpThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(
    request: Record<string, any>,
  ): Promise<string> {
    return Promise.resolve(this.realIp(request));
  }

  private realIp(request: Record<string, any>): string {
    const headers = (request.headers ?? {}) as Record<string, unknown>;

    const cf = headers["cf-connecting-ip"];
    if (typeof cf === "string" && cf.length > 0) {
      return cf;
    }

    const forwarded = headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.length > 0) {
      const first = forwarded.split(",")[0]?.trim();
      if (first !== undefined && first.length > 0) {
        return first;
      }
    }

    const candidate: unknown =
      request.ip ?? request.socket?.remoteAddress;
    return typeof candidate === "string" && candidate.length > 0
      ? candidate
      : "unknown";
  }
}
