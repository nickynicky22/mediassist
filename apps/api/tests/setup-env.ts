process.env.NODE_ENV = "test";
process.env.PORT = "3000";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "mysql://mediassist:mediassist@127.0.0.1:13306/mediassist_test";
process.env.JWT_SECRET = "test-jwt-secret-at-least-32-characters-long";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-at-least-32-characters";
process.env.INTERNAL_SERVICE_TOKEN = "test-internal-token";
process.env.AI_SERVICE_URL = "http://127.0.0.1:9";
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "silent";
// Origine explicite : permet de vérifier le rejet des origines étrangères.
process.env.CORS_ORIGIN = "http://127.0.0.1:5173";
process.env.APP_PUBLIC_URL = "http://127.0.0.1:5173";
// Active le chiffrement au repos pendant les tests pour vérifier le stockage.
process.env.CONTENT_ENCRYPTION_KEY = "test-content-encryption-key-at-least-32-chars";
