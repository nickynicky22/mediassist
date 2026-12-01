-- =============================================================================
-- 003 — Durcissement de session et limites partagées
--
-- 1. users.token_version : invalide immédiatement les jetons d'accès déjà émis
--    lors d'une déconnexion, d'un changement de mot de passe ou de statut.
-- 2. rate_limits : compteurs de débit persistants, valables sur plusieurs
--    instances (les anciens compteurs en mémoire disparaissaient au redémarrage).
-- =============================================================================

ALTER TABLE users
  ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER locked_until;

CREATE TABLE IF NOT EXISTS rate_limits (
  rate_key      VARCHAR(191) NOT NULL,
  window_start  DATETIME(3) NOT NULL,
  hits          INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (rate_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
