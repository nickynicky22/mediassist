-- =============================================================================
-- 007_email_verification.sql — preuve de possession de l'adresse email
--
-- L'inscription est libre depuis la migration 006 : sans vérification, une
-- adresse inventée suffit à créer un compte (spam, réinitialisations perdues).
-- Cette migration ajoute les jetons à usage unique envoyés par email.
--
-- Les comptes déjà présents sont marqués vérifiés : ils ont été créés par
-- invitation nominative ou pendant le pilote, avec une adresse connue.
-- Idempotente : CREATE TABLE IF NOT EXISTS + UPDATE sans effet au 2e passage.
-- =============================================================================

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_evt_token (token_hash),
  KEY idx_evt_user (user_id, used_at),
  CONSTRAINT fk_evt_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

UPDATE users
SET email_verified_at = UTC_TIMESTAMP()
WHERE email_verified_at IS NULL;
