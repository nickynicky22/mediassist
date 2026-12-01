-- =============================================================================
-- 004 — Double authentification TOTP
--
-- users.totp_secret      : secret TOTP, chiffré applicativement (AES-256-GCM).
-- users.totp_enabled_at  : NULL tant que la 2FA n'est pas confirmée.
-- mfa_recovery_codes     : codes de secours à usage unique, stockés hachés.
-- =============================================================================

ALTER TABLE users
  ADD COLUMN totp_secret VARCHAR(255) NULL AFTER token_version,
  ADD COLUMN totp_enabled_at DATETIME NULL AFTER totp_secret;

CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  code_hash   CHAR(64) NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_mfa_code (code_hash),
  KEY idx_mfa_user (user_id),
  CONSTRAINT fk_mfa_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
