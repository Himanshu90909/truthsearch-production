// Google sign-in (OAuth 2.0 authorization-code flow).
//
// The app's own email/password accounts and Google accounts land on the same
// user row and the same session cookie, so a Google user gets exactly the same
// saved research, collections and feedback as a password user. Nothing here
// trusts the browser: the state value is compared against an httpOnly cookie
// before any code exchange happens.
import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import { getSessionCookieOptions } from "./_core/cookies";
import { createLocalSession, createLocalUser, getUserByEmail } from "./db";
import { LOCAL_SESSION_COOKIE, SESSION_TTL_MS, hashPassword, normalizeEmail } from "./auth-local";

const STATE_COOKIE = "ts_oauth_state";
const STATE_TTL_MS = 1000 * 60 * 10;

function baseUrl(req: Request) {
  const configured = (process.env.GOOGLE_PUBLIC_BASE_URL || process.env.PUBLIC_BASE_URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  return `${req.protocol}://${req.get("host")}`;
}

function redirectUri(req: Request) {
  const configured = (process.env.GOOGLE_REDIRECT_URI || "").trim();
  if (configured) return configured;
  return `${baseUrl(req)}/api/auth/google/callback`;
}

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

type GoogleProfile = { email: string; name: string | null; picture: string | null };

async function exchangeCode(req: Request, code: string): Promise<string> {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
    redirect_uri: redirectUri(req),
    grant_type: "authorization_code",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = (await res.json()) as { access_token?: string; error?: string; error_description?: string };
  if (!res.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || `Google token exchange failed (${res.status})`);
  }
  return payload.access_token;
}

async function fetchProfile(accessToken: string): Promise<GoogleProfile> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Google profile request failed (${res.status})`);
  const data = (await res.json()) as { email?: string; email_verified?: boolean; name?: string; picture?: string };
  const email = normalizeEmail(data.email || "");
  if (!email) throw new Error("Google did not return an email address for this account.");
  if (data.email_verified === false) throw new Error("That Google email is not verified.");
  return { email, name: data.name?.trim() || null, picture: data.picture || null };
}

export function registerGoogleAuth(app: Express) {
  app.get("/api/auth/providers", (_req, res) => {
    res.json({ email: true, google: googleConfigured() });
  });

  app.get("/api/auth/google/start", (req, res) => {
    if (!googleConfigured()) {
      res.status(503).json({ error: "Google sign-in is not configured on this deployment." });
      return;
    }
    const state = crypto.randomBytes(24).toString("hex");
    // `next` lets the Firebase-hosted copy send the user back to itself after
    // the callback, instead of stranding them on the API origin.
    const next = typeof req.query.next === "string" && /^https:\/\/[a-z0-9.-]+$/i.test(req.query.next) ? req.query.next : "";
    res.cookie(STATE_COOKIE, next ? `${state}|${next}` : state, {
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: true,
      maxAge: STATE_TTL_MS,
    });
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID || "");
    url.searchParams.set("redirect_uri", redirectUri(req));
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", state);
    url.searchParams.set("prompt", "select_account");
    res.redirect(url.toString());
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    const rawState = req.cookies?.[STATE_COOKIE] as string | undefined;
    const [expectedState, next] = (rawState || "").split("|");
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const destination = next || `${baseUrl(req)}/`;
    const fail = (message: string) => res.redirect(`${destination}?auth_error=${encodeURIComponent(message)}`);

    if (typeof req.query.error === "string") return fail(req.query.error);
    if (!code) return fail("Google did not return an authorization code.");
    if (!expectedState || !state || state !== expectedState) return fail("Sign-in state did not match. Please try again.");

    try {
      res.clearCookie(STATE_COOKIE, { path: "/" });
      const accessToken = await exchangeCode(req, code);
      const profile = await fetchProfile(accessToken);

      let user = await getUserByEmail(profile.email);
      if (!user) {
        // Google accounts get an unguessable local password so the row satisfies
        // the same constraints as an email account without ever being known.
        const passwordHash = await hashPassword(crypto.randomBytes(32).toString("hex"));
        user = await createLocalUser({ email: profile.email, name: profile.name, passwordHash });
      }
      const { token } = await createLocalSession(user.id);
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(LOCAL_SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      res.redirect(destination);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Google sign-in failed.");
    }
  });
}
