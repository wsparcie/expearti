import type { Request, Response } from "express";

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

const ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function parseCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  if (header === undefined || header === "") {
    return undefined;
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }
    const key = part.slice(0, separator).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return undefined;
}

/** Store the session in HttpOnly cookies so page JS cannot read the tokens. */
export function setAuthCookies(
  response: Response,
  tokens: { token: string; refreshToken: string },
): void {
  const secure = process.env.NODE_ENV === "production";
  response.cookie(ACCESS_COOKIE, tokens.token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_MAX_AGE_MS,
  });
  response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_MAX_AGE_MS,
  });
}

export function clearAuthCookies(response: Response): void {
  const secure = process.env.NODE_ENV === "production";
  response.clearCookie(ACCESS_COOKIE, {
    path: "/",
    secure,
    sameSite: "lax",
  });
  response.clearCookie(REFRESH_COOKIE, {
    path: "/",
    secure,
    sameSite: "lax",
  });
}

export function tokenFromRequest(request: Request): string | undefined {
  return parseCookie(request.headers.cookie, ACCESS_COOKIE);
}
