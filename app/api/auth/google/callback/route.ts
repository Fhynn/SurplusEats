import { UserRole, UserStatus } from "@prisma/client";
import { NextResponse } from "next/server";

import { createSessionToken, setSessionCookie } from "@/lib/auth-session";
import { createPersistedSession } from "@/lib/auth-session-records";
import {
  exchangeGoogleCode,
  getGoogleOAuthCredentials,
  getGoogleOAuthStateCookieName,
  getGoogleUserInfo,
} from "@/lib/google-oauth";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function createLoginRedirect(request: Request, error?: string) {
  const loginUrl = new URL("/", request.url);

  if (error) {
    loginUrl.searchParams.set("auth_error", error);
  }

  return NextResponse.redirect(loginUrl);
}

function clearGoogleStateCookie(response: NextResponse) {
  response.cookies.set(getGoogleOAuthStateCookieName(), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

function normalizeGoogleSubject(subject: string) {
  return `google:${subject}`;
}

export async function GET(request: Request) {
  const rateLimit = await enforceRateLimit(request, {
    keyPrefix: "auth-google-callback-ip",
    max: 30,
    windowMs: 10 * 60 * 1000,
    auditAction: "GOOGLE_LOGIN_CALLBACK_RATE_LIMIT_BLOCKED",
  });

  if (!rateLimit.allowed) {
    return rateLimit.response;
  }

  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stateCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${getGoogleOAuthStateCookieName()}=`))
    ?.split("=")[1];

  if (!clientId || !clientSecret) {
    const response = createLoginRedirect(request, "google_config");
    clearGoogleStateCookie(response);
    return response;
  }

  if (error) {
    const response = createLoginRedirect(request, "google_cancelled");
    clearGoogleStateCookie(response);
    return response;
  }

  if (!code || !state || !stateCookie || state !== stateCookie) {
    const response = createLoginRedirect(request, "google_state");
    clearGoogleStateCookie(response);
    return response;
  }

  try {
    const accessToken = await exchangeGoogleCode({ request, code });
    const googleUser = await getGoogleUserInfo(accessToken);

    if (!googleUser.email_verified) {
      const response = createLoginRedirect(request, "google_email_unverified");
      clearGoogleStateCookie(response);
      return response;
    }

    const email = googleUser.email.toLowerCase();
    const authUserId = normalizeGoogleSubject(googleUser.sub);
    const user = await prisma.$transaction(async (tx) => {
      const existingByAuthId = await tx.user.findUnique({
        where: { authUserId },
      });
      const existingByEmail = existingByAuthId
        ? null
        : await tx.user.findUnique({ where: { email } });
      const existingUser = existingByAuthId ?? existingByEmail;

      if (existingUser) {
        if (existingUser.role !== UserRole.CUSTOMER) {
          throw new Error("role_not_customer");
        }

        if (
          existingUser.authUserId &&
          existingUser.authUserId !== authUserId
        ) {
          throw new Error("email_already_linked");
        }

        return tx.user.update({
          where: { id: existingUser.id },
          data: {
            authUserId,
            avatarUrl: existingUser.avatarUrl || googleUser.picture || null,
            emailVerified: existingUser.emailVerified ?? new Date(),
            status: existingUser.status,
          },
        });
      }

      return tx.user.create({
        data: {
          authUserId,
          email,
          name: googleUser.name || email.split("@")[0] || "Customer ResQFood",
          avatarUrl: googleUser.picture || null,
          role: UserRole.CUSTOMER,
          status: UserStatus.ACTIVE,
          emailVerified: new Date(),
        },
      });
    });

    if (user.status !== UserStatus.ACTIVE) {
      const response = createLoginRedirect(request, "account_inactive");
      clearGoogleStateCookie(response);
      return response;
    }

    const persistedSession = await createPersistedSession({
      userId: user.id,
      request,
      kind: "LOGIN",
      rememberMe: true,
    });
    const token = await createSessionToken(
      {
        sessionId: persistedSession.tokenId,
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        ownerStatus: "NONE",
      },
      true,
    );
    const response = NextResponse.redirect(new URL("/home", request.url));

    setSessionCookie(response, token, persistedSession.maxAgeSeconds);
    clearGoogleStateCookie(response);

    return response;
  } catch (callbackError) {
    const message =
      callbackError instanceof Error ? callbackError.message : "google_failed";
    const response = createLoginRedirect(
      request,
      message === "role_not_customer"
        ? "google_role"
        : message === "email_already_linked"
          ? "google_linked"
          : "google_failed",
    );

    clearGoogleStateCookie(response);

    return response;
  }
}
