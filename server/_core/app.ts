import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { registerPlaygroundRoutes } from "../playground";
import { firestoreHealth, firebaseConfigured, firebaseProjectId } from "../firebase";
import { providerStatus } from "../providerStatus";
import { registerGoogleAuth } from "../google-auth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { applyFrontendCors, createFrontendOriginAllowlist } from "./frontendCors";

const allowedFrontendOrigins = createFrontendOriginAllowlist();

// Build the Express app without binding a port or touching the filesystem.
// Used both by the classic standalone server (server/_core/index.ts) and by
// serverless entrypoints (api/index.ts) where the function handler is the
// Express app itself. Static serving of the built client stays in the
// standalone entrypoint so the serverless bundle never imports vite or uses
// import.meta helpers that may not survive bundling.
export function createApp(): express.Express {
  const app = express();

  app.get("/api/status/providers", async (_req, res) => {
    try { res.json(await providerStatus()); } catch (error) { res.status(500).json({ error: error instanceof Error ? error.message : "probe failed" }); }
  });

  app.get("/healthz", (_req, res) => res.status(200).json({ status: "ok" }));

  // Firebase (Firestore) connection state. Reports what the deployment can
  // actually do: configured means a service account is present, ok means a real
  // Firestore request succeeded just now.
  registerGoogleAuth(app);

  app.get("/api/firebase/status", async (_req, res) => {
    const health = await firestoreHealth();
    res.status(health.ok ? 200 : 503).json({
      provider: "firebase",
      service: "firestore",
      configured: firebaseConfigured(),
      projectId: firebaseProjectId(),
      ok: health.ok,
      error: health.error ?? null,
      checkedAt: new Date().toISOString(),
    });
  });

  // Allow the public Vercel frontend to call the managed backend directly when
  // Vercel Deployment Protection intercepts its same-origin /api path.
  app.use((req, res, next) => {
    const allowed = applyFrontendCors(req, res, allowedFrontendOrigins);
    if (req.method === "OPTIONS") {
      res.sendStatus(allowed ? 204 : 403);
      return;
    }
    next();
  });

  // Body parser with a larger size limit for file uploads. On serverless hosts
  // (Vercel) the platform already parses the JSON body before the handler
  // runs; re-parsing a drained stream would produce an empty object, so skip
  // the parser whenever req.body is already populated.
  app.use((req, res, next) => {
    if (req.body !== undefined && typeof req.body === "object" && Object.keys(req.body as object).length > 0) {
      next();
      return;
    }
    express.json({ limit: "50mb" })(req, res, next);
  });
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerPlaygroundRoutes(app);

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  return app;
}
