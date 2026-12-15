-- =============================================================================
-- 009_demo_mode.sql — sessions de démonstration isolées
--
-- Chaque visiteur qui essaie la démo reçoit un compte jetable (`users.is_demo`
-- = 1) et une session démo (`demo_sessions`) expirant au bout de 30 minutes.
-- Les données de démonstration suivent le compte et sont supprimées en cascade.
--
-- Idempotente : colonne ajoutée seulement si absente, table créée si besoin.
-- =============================================================================

SET @has_is_demo := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'is_demo'
);
SET @sql := IF(
  @has_is_demo = 0,
  'ALTER TABLE users ADD COLUMN is_demo TINYINT(1) NOT NULL DEFAULT 0 AFTER token_version',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS demo_sessions (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  expires_at  DATETIME NOT NULL,
  revoked_at  DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_demo_user (user_id, expires_at),
  KEY idx_demo_expiry (expires_at),
  CONSTRAINT fk_demo_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
