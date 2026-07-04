import { NextResponse } from "next/server";

import {
  createGoogleAuthorizationUrl,
  createGoogleOAuthState,
  getGoogleOAuthCredentials,
  getGoogleOAuthStateCookieName,
} from "@/lib/google-oauth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectToLogin(request: Request, error: string) {
  const loginUrl = new URL("/", request.url);

  loginUrl.searchParams.set("auth_error", error);

  return NextResponse.redirect(loginUrl);
}

export async function GET(request: Request) {
  const rateLimit = await enforceRateLimit(request, {
    keyPrefix: "auth-google-start-ip",
    max: 30,
    windowMs: 10 * 60 * 1000,
    auditAction: "GOOGLE_LOGIN_START_RATE_LIMIT_BLOCKED",
  });

  if (!rateLimit.allowed) {
    return rateLimit.response;
  }

  const { clientId, clientSecret } = getGoogleOAuthCredentials();

  if (!clientId || !clientSecret) {
    return redirectToLogin(request, "google_config");
  }

  const state = createGoogleOAuthState();
  const response = NextResponse.redirect(
    createGoogleAuthorizationUrl({ request, state }),
  );

  response.cookies.set(getGoogleOAuthStateCookieName(), state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });

  return response;
}
