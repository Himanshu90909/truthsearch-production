import { z } from "zod";
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { parse as parseCookieHeader } from "cookie";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { addClaim, addCitation, addEvidence, addMessage, addPassage, addQuery, addSource, createSession, createCollection, createLocalSession, createLocalUser, deleteCollection, deleteLocalSession, eventMetrics, getSession, getUserByEmail, listCollections, listSessions, matchPassageId, recordEvent, recordResearchFeedback, setSessionCollection, updateSession } from "./db";
import { LOCAL_SESSION_COOKIE, SESSION_TTL_MS, hashPassword, newSessionToken, normalizeEmail, validateEmail, verifyPassword } from "./auth-local";
import { storagePut } from "./storage";
import { buildModeQueries, classifyIntent, conductResearch, makeQueries, RESEARCH_MODES } from "./research";
import { providerRegistry, providerStatuses, providersForIntent } from "./providers/registry";
import { gnaniConfigured, gnaniSpeak, gnaniTranscribe, STT_LANGUAGES, TTS_LANGUAGES } from "./gnani";
import { graphModelCatalog, MAX_GRAPH_AGENTS } from "./playground";

const questionInput = z.object({ question: z.string().trim().min(1).max(1200) });

// On serverless hosts (Vercel) background promises die when the response is
// sent, so research runs synchronously there by default. SYNC_RESEARCH=false forces
// the fire-and-forget behaviour (standalone server with a real database).
const SYNC_RESEARCH = process.env.SYNC_RESEARCH ? process.env.SYNC_RESEARCH === "true" : process.env.VERCEL === "1";

import type { ResearchMode } from "./research";
import { mirrorResearchSession } from "./firebase";
async function runResearch(id: number, question: string, userId: number | null, userAttachments: { contextText?: string; imageUrls?: string[]; imageDataUrls?: string[] } | undefined, mode: ResearchMode, options: { ultraResearch?: boolean; graphModelIds?: string[] } = {}) {
  const startedAt = Date.now();
  try {
    await updateSession(id, { status: "researching" });
    await addMessage(id, "system", "Research started. Progress reflects completed backend actions only.");
    const result = await conductResearch(question, (progress) => { void addMessage(id, "system", `${progress.stage}: ${progress.detail}`); }, userAttachments, mode, options);
    for (const q of result.plan.queries) await addQuery(id, q, result.plan.providers.join(" + "), "searched", result.sources.length);
    const sourceIds: number[] = []; const passageIds: number[][] = [];
    for (const source of result.sources) { const sourceId = await addSource(id, source); sourceIds.push(sourceId); const ids: number[] = []; for (let i = 0; i < source.passages.length; i++) ids.push(await addPassage(sourceId, i, source.passages[i])); passageIds.push(ids); }
    for (let evidenceIndex = 0; evidenceIndex < result.evidence.length; evidenceIndex++) { const evidence = result.evidence[evidenceIndex]!; const status = result.plan.claimStatuses[evidenceIndex]; const persistedStatus = status === "conflicting" ? "mixed" : status === "verified" ? "verified" : "unsupported"; const claimId = await addClaim(id, evidence.claim, evidence.supportScore, persistedStatus); const source = result.sources[evidence.sourceId]; const passageId = source ? matchPassageId(source.passages, evidence.quote, passageIds[evidence.sourceId] || []) : 0; const sourceId = sourceIds[evidence.sourceId] || 0; if (passageId && sourceId) { await addEvidence(claimId, passageId, evidence.quote, evidence.supportScore); await addCitation(claimId, sourceId, status === "verified"); } }
    await addMessage(id, "assistant", result.answer);
    await updateSession(id, { status: "completed", answer: result.answer, plan: result.plan });
    // Mirror the finished session into Firestore when the deployment has a
    // Firebase service account. Best effort: research never fails because of it.
    // Awaited (bounded) rather than fire-and-forget: on serverless the function
    // is frozen as soon as the response is sent, which dropped the write.
    await Promise.race([
      mirrorResearchSession({ id, question, answer: result.answer, userId, sources: result.sources.length, mode }),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 4000)),
    ]);
    void recordEvent("research.completed", userId, { latencyMs: Date.now() - startedAt, sources: result.sources.length, mode });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research failed for an unknown reason.";
    await addMessage(id, "system", `failed: ${message}`);
    await updateSession(id, { status: "failed", error: message });
    void recordEvent("research.failed", userId, { latencyMs: Date.now() - startedAt, error: message.slice(0, 200), mode });
  }
}

// ---------------------------------------------------------------------------
// Usage guards: sliding-window hourly limits, per signed-in user or client IP.
// In-memory (per instance) — good enough for a public beta; swap for Redis when
// the queue-backed worker phase lands.
// ---------------------------------------------------------------------------
const RATE_WINDOW_MS = 60 * 60 * 1000;
const rateBuckets = new Map<string, number[]>();
function checkRate(key: string, limit: number): boolean {
  const now = Date.now();
  const hits = (rateBuckets.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= limit) { rateBuckets.set(key, hits); return false; }
  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 5000) {
    rateBuckets.forEach((timestamps, bucket) => {
      if (!timestamps.some((timestamp) => now - timestamp < RATE_WINDOW_MS)) rateBuckets.delete(bucket);
    });
  }
  return true;
}
function rateKey(ctx: { user: { id: number } | null; req: { headers: Record<string, unknown> } }): string {
  if (ctx.user) return `user:${ctx.user.id}`;
  const forwarded = ctx.req.headers["x-forwarded-for"];
  const ip = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "anonymous";
  return `ip:${ip}`;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user ? { id: opts.ctx.user.id, name: opts.ctx.user.name, email: opts.ctx.user.email, role: opts.ctx.user.role } : null),
    register: publicProcedure.input(z.object({ email: z.string().trim().max(320), password: z.string().min(8).max(200), name: z.string().trim().min(1).max(80).optional() })).mutation(async ({ input, ctx }) => {
      if (!checkRate(rateKey(ctx), 5)) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Registration limit reached. Try again later." });
      const email = normalizeEmail(input.email);
      if (!validateEmail(email)) throw new Error("Enter a valid email address.");
      if (await getUserByEmail(email)) throw new Error("An account with that email already exists — sign in instead.");
      const passwordHash = await hashPassword(input.password);
      const user = await createLocalUser({ email, name: input.name ?? email.split("@")[0], passwordHash });
      const { token } = await createLocalSession(user.id);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(LOCAL_SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      void recordEvent("account.registered", user.id, { domain: email.split("@")[1] ?? null });
      return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
    }),
    login: publicProcedure.input(z.object({ email: z.string().trim().max(320), password: z.string().min(1).max(200) })).mutation(async ({ input, ctx }) => {
      if (!checkRate(rateKey(ctx), 30)) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Sign-in limit reached. Try again later." });
      const email = normalizeEmail(input.email);
      const user = await getUserByEmail(email);
      if (!user || !user.passwordHash) throw new Error("Email or password is incorrect.");
      if (!(await verifyPassword(input.password, user.passwordHash))) throw new Error("Email or password is incorrect.");
      const { token } = await createLocalSession(user.id);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(LOCAL_SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      void recordEvent("account.login", user.id, null);
      return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
    }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      const token = parseCookieHeader(ctx.req.headers.cookie ?? "")[LOCAL_SESSION_COOKIE];
      if (token) await deleteLocalSession(token);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      if (token) ctx.res.clearCookie(LOCAL_SESSION_COOKIE, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  research: router({
    providers: publicProcedure.query(() => ({ web: process.env.ENABLE_PAID_SEARCH === "true" && (process.env.SEARCH_PROVIDER === "brave" || process.env.SEARCH_PROVIDER === "tavily") ? process.env.SEARCH_PROVIDER : "duckduckgo", academic: process.env.ACADEMIC_SEARCH_PROVIDER || "arxiv", paidSearchEnabled: process.env.ENABLE_PAID_SEARCH === "true", configured: true, knowledge: providerStatuses() })),
    graphModels: publicProcedure.query(() => graphModelCatalog()),
    health: publicProcedure.query(async () => { const statuses = providerStatuses(); const checks = await Promise.all(statuses.map(async (status) => { const provider = providerRegistry.get(status.name); if (!provider) return status; if (!status.enabled) return status; const healthy = await provider.healthCheck(); return { ...status, status: healthy ? "healthy" as const : "unavailable" as const, ...(healthy ? {} : { reason: "Health check failed or provider is rate limited." }) }; })); return checks; }),
    plan: publicProcedure.input(z.object({ question: questionInput.shape.question, mode: z.enum(RESEARCH_MODES).default("quick") })).query(({ input }) => { const intent = classifyIntent(input.question); return { queries: buildModeQueries(input.question, input.mode), mode: input.mode, intent, providers: providersForIntent(intent), bounded: true, maxRounds: Number(process.env.MAX_RESEARCH_ROUNDS || 3) }; }),
    start: publicProcedure.input(z.object({
      question: z.string().trim().min(1).max(1200),
      mode: z.enum(RESEARCH_MODES).default("quick"),
      contextText: z.string().max(60000).optional(),
      imageUrls: z.array(z.string().url().max(600)).max(4).optional(),
      imageDataUrls: z.array(z.string().regex(/^data:image\/(jpeg|png|webp);base64,/).max(1_600_000)).max(4).optional(),
      ultraResearch: z.boolean().default(false),
      graphModelIds: z.array(z.string().trim().min(1).max(160)).max(MAX_GRAPH_AGENTS).default([]),
      graphSpendAcknowledged: z.boolean().default(false),
    }).superRefine((input, ctx) => {
      if (new Set(input.graphModelIds).size !== input.graphModelIds.length) {
        ctx.addIssue({ code: "custom", path: ["graphModelIds"], message: "Choose each model node only once." });
      }
      if (input.graphModelIds.length && !input.ultraResearch) {
        ctx.addIssue({ code: "custom", path: ["graphModelIds"], message: "Enable Ultra Research before selecting Playground reviewer nodes." });
      }
      if (input.graphModelIds.length && !input.graphSpendAcknowledged) {
        ctx.addIssue({ code: "custom", path: ["graphSpendAcknowledged"], message: "Confirm provider pricing/quota before running selected model nodes." });
      }
      if (input.mode === "image" && input.ultraResearch) {
        ctx.addIssue({ code: "custom", path: ["ultraResearch"], message: "Ultra research graph is unavailable in image-generation mode." });
      }
    })).mutation(async ({ input, ctx }) => {
      if (!checkRate(rateKey(ctx), ctx.user ? 40 : 8)) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Hourly research limit reached. Sign in for more, or try again later." });
      if (input.graphModelIds.length) {
        const configured = new Set(graphModelCatalog().filter((model) => model.configured && !model.image).map((model) => model.id));
        if (input.graphModelIds.some((id) => !configured.has(id))) throw new TRPCError({ code: "BAD_REQUEST", message: "One or more selected model nodes are not configured for research on this deployment." });
        if (!checkRate(`${rateKey(ctx)}:graph`, 3)) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Ultra graph model-call limit reached. Try again later." });
      }
      const anonymousToken = ctx.user ? undefined : newSessionToken();
      const tokenHash = anonymousToken ? createHash("sha256").update(anonymousToken).digest("hex") : undefined;
      const id = await createSession(input.question, ctx.user?.id, tokenHash);
      void recordEvent("research.started", ctx.user?.id ?? null, { mode: input.mode, ultraResearch: input.ultraResearch, graphAgents: input.graphModelIds.length });
      const research = runResearch(id, input.question, ctx.user?.id ?? null, { contextText: input.contextText, imageUrls: input.imageUrls, imageDataUrls: input.imageDataUrls }, input.mode, { ultraResearch: input.ultraResearch, graphModelIds: input.graphModelIds });
      if (SYNC_RESEARCH) await research; else void research;
      return { id, ...(anonymousToken ? { anonymousToken } : {}) };
    }),
    list: publicProcedure.input(z.object({ limit: z.number().int().min(1).max(100).optional() }).optional()).query(({ input, ctx }) => ctx.user ? listSessions(ctx.user.id, input?.limit || 30) : []),
    get: publicProcedure.input(z.object({ id: z.number().int().positive(), anonymousToken: z.string().min(40).max(100).optional() })).query(({ input, ctx }) => getSession(input.id, ctx.user?.id ?? null, input.anonymousToken ? createHash("sha256").update(input.anonymousToken).digest("hex") : undefined)),
    attachImage: publicProcedure.input(z.object({ filename: z.string().trim().min(1).max(200), dataUrl: z.string().regex(/^data:image\/(jpeg|png|webp);base64,/).max(7_500_000) })).mutation(async ({ input, ctx }) => { if (!checkRate(rateKey(ctx), ctx.user ? 60 : 12)) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Image upload limit reached. Try again later." }); try { const meta = input.dataUrl.slice(0, input.dataUrl.indexOf(",")); const mime = meta.slice(5, meta.indexOf(";")); const buffer = Buffer.from(input.dataUrl.slice(input.dataUrl.indexOf(",") + 1), "base64"); if (buffer.byteLength > 5 * 1024 * 1024) throw new Error("Image is larger than the 5 MB upload limit."); const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg"; const { url } = await storagePut(`attachments/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`, new Uint8Array(buffer), mime); return { url }; } catch (error) { throw new Error(error instanceof Error ? error.message : "Image upload failed. Try another image."); } }),
    extractDocument: publicProcedure.input(z.object({ filename: z.string().trim().min(1).max(200), dataUrl: z.string().min(10).max(11_000_000) })).mutation(async ({ input }) => { try { const base64 = input.dataUrl.includes(",") ? input.dataUrl.slice(input.dataUrl.indexOf(",") + 1) : input.dataUrl; const buffer = Buffer.from(base64, "base64"); const name = input.filename.toLowerCase(); let text = ""; if (name.endsWith(".pdf")) { const { extractText, getDocumentProxy } = await import("unpdf"); const pdf = await getDocumentProxy(new Uint8Array(buffer)); const extracted = await extractText(pdf, { mergePages: true }); text = extracted.text || ""; } else if (name.endsWith(".docx")) { const mammoth = await import("mammoth"); const extracted = await mammoth.extractRawText({ buffer }); text = extracted.value || ""; } else if (name.endsWith(".xlsx")) { const xlsx = await import("xlsx"); const workbook = xlsx.read(buffer, { type: "buffer" }); text = workbook.SheetNames.map((sheetName) => `--- Sheet: ${sheetName} ---\n${xlsx.utils.sheet_to_csv(workbook.Sheets[sheetName])}`).join("\n\n"); } else if (name.endsWith(".txt") || name.endsWith(".csv") || name.endsWith(".md")) { text = buffer.toString("utf-8"); } else if (name.endsWith(".doc")) { throw new Error("Legacy .doc files are not supported — please upload the .docx version."); } else { throw new Error("That document type is not supported. Use PDF, DOCX, XLSX, TXT, CSV, or MD."); } const clean = text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim(); if (clean.length < 60) throw new Error("No readable text could be extracted from this document."); return { text: clean.slice(0, 60000), characters: clean.length }; } catch (error) { throw new Error(error instanceof Error ? error.message : "Document processing failed. Try another file."); } }),
    feedback: publicProcedure.input(z.object({ sessionId: z.number().int().positive(), anonymousToken: z.string().min(40).max(100).optional(), helpful: z.boolean(), reason: z.enum(["incorrect_information", "bad_source", "missing_information", "citation_problem", "too_long", "too_short"]).optional() })).mutation(async ({ input, ctx }) => { const existing = await getSession(input.sessionId, ctx.user?.id ?? null, input.anonymousToken ? createHash("sha256").update(input.anonymousToken).digest("hex") : undefined); if (!existing) throw new Error("Research session not found."); await recordResearchFeedback(input.sessionId, ctx.user?.id ?? null, input.helpful, input.reason ?? null); void recordEvent("research.feedback", ctx.user?.id ?? null, { sessionId: input.sessionId, helpful: input.helpful, reason: input.reason ?? null }); return { ok: true }; }),
  followUp: publicProcedure.input(z.object({ id: z.number().int().positive(), anonymousToken: z.string().min(40).max(100).optional(), question: z.string().trim().min(8).max(1200) })).mutation(async ({ input, ctx }) => { if (!checkRate(rateKey(ctx), ctx.user ? 40 : 8)) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Hourly research limit reached. Sign in for more, or try again later." }); const existing = await getSession(input.id, ctx.user?.id ?? null, input.anonymousToken ? createHash("sha256").update(input.anonymousToken).digest("hex") : undefined); if (!existing) throw new Error("Research session not found."); await addMessage(input.id, "user", input.question); const context = existing.session.answer ? `\nPrevious verified answer:\n${existing.session.answer.slice(0, 30000)}` : ""; const followUpQuestion = `${existing.session.question}\nFollow-up question: ${input.question}${context}`; const nextAnonymousToken = ctx.user ? undefined : newSessionToken(); const nextTokenHash = nextAnonymousToken ? createHash("sha256").update(nextAnonymousToken).digest("hex") : undefined; const newId = await createSession(`${existing.session.question}\nFollow-up: ${input.question}`, ctx.user?.id, nextTokenHash); const research = runResearch(newId, followUpQuestion, ctx.user?.id ?? null, undefined, ((existing.session.plan as { mode?: "quick" | "deep" | "academic" | "verify" } | null)?.mode) || "quick"); if (SYNC_RESEARCH) await research; else void research; return { id: newId, ...(nextAnonymousToken ? { anonymousToken: nextAnonymousToken } : {}) }; }),
  }),
  collections: router({
    list: publicProcedure.query(({ ctx }) => { if (!ctx.user) throw new Error("Sign in to use collections."); return listCollections(ctx.user.id); }),
    create: publicProcedure.input(z.object({ name: z.string().trim().min(1).max(120) })).mutation(async ({ input, ctx }) => { if (!ctx.user) throw new Error("Sign in to use collections."); const id = await createCollection(ctx.user.id, input.name); void recordEvent("collection.created", ctx.user.id, null); return { id }; }),
    remove: publicProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => { if (!ctx.user) throw new Error("Sign in to use collections."); await deleteCollection(ctx.user.id, input.id); return { success: true } as const; }),
    assign: publicProcedure.input(z.object({ sessionId: z.number().int().positive(), collectionId: z.number().int().positive().nullable() })).mutation(async ({ input, ctx }) => { if (!ctx.user) throw new Error("Sign in to use collections."); await setSessionCollection(input.sessionId, ctx.user.id, input.collectionId); return { success: true } as const; }),
  }),
  gnani: router({
    // Voice layer backed by Gnani AI (api.vachana.ai):
    //  - transcribe: speak your research question (Prisma v2.5 STT)
    //  - speak: hear the answer read aloud (Timbre v2.5 TTS)
    available: publicProcedure.query(() => ({ configured: gnaniConfigured() })),
    transcribe: publicProcedure.input(z.object({ audioBase64: z.string().min(10).max(15_000_000), mimeType: z.string().trim().min(3).max(60).default("audio/wav"), languageCode: z.enum(STT_LANGUAGES).default("indic-auto") })).mutation(async ({ input }) => { if (!gnaniConfigured()) throw new Error("Voice input is not configured on this deployment: set GNANI_API_KEY."); try { return await gnaniTranscribe({ audioBase64: input.audioBase64, mimeType: input.mimeType, languageCode: input.languageCode }); } catch (error) { throw new Error(error instanceof Error ? error.message : "Transcription failed."); } }),
    speak: publicProcedure.input(z.object({ text: z.string().trim().min(1).max(6000), language: z.enum(TTS_LANGUAGES).default("auto"), voice: z.string().trim().min(1).max(60).optional() })).mutation(async ({ input }) => { if (!gnaniConfigured()) throw new Error("Spoken answers are not configured on this deployment: set GNANI_API_KEY."); try { return await gnaniSpeak({ text: input.text, language: input.language, voice: input.voice }); } catch (error) { throw new Error(error instanceof Error ? error.message : "Speech synthesis failed."); } }),
  }),
  admin: router({
    metrics: publicProcedure.input(z.object({ days: z.number().int().min(1).max(90).optional() }).optional()).query(async ({ input, ctx }) => {
      const adminToken = (process.env.ADMIN_METRICS_TOKEN || "").trim();
      const provided = String(ctx.req.headers["x-admin-metrics-token"] || "").trim();
      const authorized = ctx.user?.role === "admin" || (adminToken !== "" && provided !== "" && provided === adminToken);
      if (!authorized) throw new TRPCError({ code: "UNAUTHORIZED", message: "Admin access required." });
      return eventMetrics(input?.days ?? 30);
    }),
  }),
});
export type AppRouter = typeof appRouter;
