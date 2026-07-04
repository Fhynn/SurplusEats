const googleOAuthStateCookie = "resqfood_google_oauth_state";
const googleOAuthScope = "openid email profile";
const googleAuthEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
const googleTokenEndpoint = "https://oauth2.googleapis.com/token";
const googleUserInfoEndpoint = "https://openidconnect.googleapis.com/v1/userinfo";

export type GoogleUserInfo = {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
};

export function getGoogleOAuthStateCookieName() {
  return googleOAuthStateCookie;
}

export function getGoogleOAuthCredentials() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID?.trim() || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
  };
}

export function getAppBaseUrl(request: Request) {
  const configuredUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim();

  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, "");
  }

  return new URL(request.url).origin;
}

export function getGoogleOAuthRedirectUri(request: Request) {
  const configuredRedirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim();

  if (configuredRedirectUri) {
    return configuredRedirectUri;
  }

  return `${getAppBaseUrl(request)}/api/auth/google/callback`;
}

export function createGoogleOAuthState() {
  const stateBytes = new Uint8Array(24);
  crypto.getRandomValues(stateBytes);

  return Buffer.from(stateBytes).toString("base64url");
}

export function createGoogleAuthorizationUrl({
  request,
  state,
}: {
  request: Request;
  state: string;
}) {
  const { clientId } = getGoogleOAuthCredentials();
  const authorizationUrl = new URL(googleAuthEndpoint);

  authorizationUrl.searchParams.set("client_id", clientId);
  authorizationUrl.searchParams.set(
    "redirect_uri",
    getGoogleOAuthRedirectUri(request),
  );
  authorizationUrl.searchParams.set("response_type", "code");
  authorizationUrl.searchParams.set("scope", googleOAuthScope);
  authorizationUrl.searchParams.set("state", state);
  authorizationUrl.searchParams.set("prompt", "select_account");

  return authorizationUrl;
}

export async function exchangeGoogleCode({
  request,
  code,
}: {
  request: Request;
  code: string;
}) {
  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  const response = await fetch(googleTokenEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: getGoogleOAuthRedirectUri(request),
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  } | null;

  if (!response.ok || !payload?.access_token) {
    throw new Error(payload?.error_description || payload?.error || "token_failed");
  }

  return payload.access_token;
}

export async function getGoogleUserInfo(accessToken: string) {
  const response = await fetch(googleUserInfoEndpoint, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | Partial<GoogleUserInfo>
    | null;

  if (
    !response.ok ||
    !payload?.sub ||
    !payload.email ||
    typeof payload.email_verified !== "boolean"
  ) {
    throw new Error("userinfo_failed");
  }

  return payload as GoogleUserInfo;
}
