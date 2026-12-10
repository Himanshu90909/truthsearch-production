/**
 * Firebase (Firestore) bridge for TruthSearch.
 *
 * Runs on the server with the Firebase Admin service account, so no client
 * credential ever reaches the browser and Firestore security rules can stay
 * closed to anonymous traffic. Implemented against the Firestore REST API with
 * a locally signed RS256 JWT, which keeps the deployment dependency-free
 * (no firebase-admin package in the bundle).
 */
import { createSign } from "node:crypto";

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

let cachedToken: { value: string; expiresAt: number } | null = null;

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ServiceAccount;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

export function firebaseConfigured(): boolean {
  return serviceAccount() !== null;
}

export function firebaseProjectId(): string | null {
  return serviceAccount()?.project_id || process.env.FIREBASE_PROJECT_ID || null;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const account = serviceAccount();
  if (!account) throw new Error("Firebase is not configured (FIREBASE_SERVICE_ACCOUNT missing).");
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(JSON.stringify({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: issuedAt,
    exp: issuedAt + 3600,
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = base64url(signer.sign(account.private_key));
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${signature}` }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Firebase token exchange failed with HTTP ${response.status}.`);
  const payload = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!payload.access_token) throw new Error("Firebase token exchange returned no access token.");
  cachedToken = { value: payload.access_token, expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
}

function documentUrl(path: string): string {
  const project = firebaseProjectId();
  if (!project) throw new Error("Firebase project id is unknown.");
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${path}`;
}

function encodeValue(value: unknown): Record<string, unknown> {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
  return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } };
}

function encodeFields(data: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) fields[key] = encodeValue(value);
  return fields;
}

function decodeValue(value: Record<string, unknown>): unknown {
  if (!value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) return (((value.arrayValue as { values?: unknown[] })?.values) || []).map((entry) => decodeValue(entry as Record<string, unknown>));
  if ("mapValue" in value) return decodeFields(((value.mapValue as { fields?: Record<string, unknown> })?.fields) || {});
  return null;
}

function decodeFields(fields: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields || {})) data[key] = decodeValue(value as Record<string, unknown>);
  return data;
}

/** Create or replace a document at `collection/docId`. */
export async function firestoreSet(collection: string, docId: string, data: Record<string, unknown>): Promise<void> {
  const token = await accessToken();
  const response = await fetch(`${documentUrl(`${collection}/${encodeURIComponent(docId)}`)}?currentDocument.exists=false`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ fields: encodeFields({ ...data, updatedAt: new Date().toISOString() }) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return;
  // The document already exists (or the guard tripped): overwrite it instead.
  const retry = await fetch(documentUrl(`${collection}/${encodeURIComponent(docId)}`), {
    method: "PATCH",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ fields: encodeFields({ ...data, updatedAt: new Date().toISOString() }) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!retry.ok) throw new Error(`Firestore write failed with HTTP ${retry.status}.`);
}

/** Read one document, or null when it does not exist. */
export async function firestoreGet(collection: string, docId: string): Promise<Record<string, unknown> | null> {
  const token = await accessToken();
  const response = await fetch(documentUrl(`${collection}/${encodeURIComponent(docId)}`), {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Firestore read failed with HTTP ${response.status}.`);
  const payload = (await response.json()) as { fields?: Record<string, unknown> };
  return decodeFields(payload.fields || {});
}

/** Live connection check used by /api/firebase/status. */
export async function firestoreHealth(): Promise<{ ok: boolean; projectId: string | null; error?: string }> {
  if (!firebaseConfigured()) return { ok: false, projectId: null, error: "FIREBASE_SERVICE_ACCOUNT is not set on this deployment." };
  try {
    const token = await accessToken();
    const response = await fetch(documentUrl("truthsearch_meta/connection"), {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok || response.status === 404) return { ok: true, projectId: firebaseProjectId() };
    const detail = (await response.text()).slice(0, 200);
    return { ok: false, projectId: firebaseProjectId(), error: `HTTP ${response.status}: ${detail}` };
  } catch (error) {
    return { ok: false, projectId: firebaseProjectId(), error: error instanceof Error ? error.message : "Unknown Firestore error." };
  }
}

/** Mirror a finished research session into Firestore (best effort, never throws). */
export async function mirrorResearchSession(session: { id: number; question: string; answer: string | null; userId?: number | null; sources?: number; mode?: string }): Promise<boolean> {
  if (!firebaseConfigured()) return false;
  try {
    await firestoreSet("research_sessions", String(session.id), {
      sessionId: session.id,
      question: session.question,
      answer: session.answer || "",
      answerChars: (session.answer || "").length,
      userId: session.userId ?? null,
      sourceCount: session.sources ?? 0,
      mode: session.mode ?? "quick",
      completedAt: new Date().toISOString(),
      app: "truthsearch",
    });
    return true;
  } catch {
    return false;
  }
}
