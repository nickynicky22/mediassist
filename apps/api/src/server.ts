import { createApp } from "./app";
import { env } from "./config/env";
import { closeDatabase } from "./lib/db";
import { logger } from "./lib/logger";

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, environment: env.NODE_ENV }, "api_started");
});

// Une requête lente ne doit pas immobiliser une connexion indéfiniment.
// Le proxy de Render garde ses connexions inactives environ 60 s : si le
// serveur ferme les siennes plus tôt (5 s avant), le proxy réutilise une
// connexion déjà fermée et la requête échoue en 520 sans arriver jusqu'ici.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;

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
