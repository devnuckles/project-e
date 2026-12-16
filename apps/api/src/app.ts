import express, { type Express } from "express";

/**
 * Builds the Express app without starting a listener, so tests can
 * exercise it directly (see app.test.ts). server.ts does the listening.
 */
export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  // Used by deploy/api.Dockerfile's HEALTHCHECK and by the deploy script's
  // post-deploy health check (deploy/deploy.sh). Keep this cheap and
  // dependency-free so it reflects "the process is up", not "the DB is up".
  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  // Feature routes are added here once a spec exists for them (see ../README.md).

  return app;
}
