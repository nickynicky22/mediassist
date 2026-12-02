-- =============================================================================
-- 003 — Durcissement de session et limites partagées
--
-- 1. users.token_version : invalide immédiatement les jetons d'accès déjà émis
--    lors d'une déconnexion, d'un changement de mot de passe ou de statut.
-- 2. rate_limits : compteurs de débit persistants, valables sur plusieurs
--    instances (les anciens compteurs en mémoire disparaissaient au redémarrage).
--
-- Idempotente : db/schema.sql est le schéma consolidé, il contient déjà ces
-- objets pour une installation neuve. La colonne n'est donc ajoutée que si elle
-- manque (base créée par une version antérieure du schéma).
-- =============================================================================

SET @has_token_version := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'token_version'
);
SET @sql := IF(
  @has_token_version = 0,
  'ALTER TABLE users ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER locked_until',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS rate_limits (
  rate_key      VARCHAR(191) NOT NULL,
  window_start  DATETIME(3) NOT NULL,
  hits          INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (rate_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
