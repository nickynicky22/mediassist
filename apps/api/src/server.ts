import { createApp } from "./app";
import { env } from "./config/env";
import { closeDatabase } from "./lib/db";
import { logger } from "./lib/logger";

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, environment: env.NODE_ENV }, "api_started");
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, "shutdown_started");

  server.close(() => {
    void closeDatabase()
      .then(() => {
        logger.info("shutdown_complete");
        process.exit(0);
      })
      .catch((error: unknown) => {
        logger.error({ err: error }, "shutdown_failed");
        process.exit(1);
      });
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
