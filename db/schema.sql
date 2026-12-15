-- =============================================================================
-- MediAssist — schéma MySQL 8
-- 17 tables : comptes, sessions (dont sessions de démonstration),
--             consentements, conversations, messages, sources, quotas,
--             événements d'urgence, audit, configuration, limites de débit
--             partagées, codes de secours 2FA.
--
-- À exécuter sur une base vide. Les dates sont en UTC.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS mediassist
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE mediassist;

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- -----------------------------------------------------------------------------
-- 1. users — inscription libre (le plafond de 3 comptes a été retiré)
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username          VARCHAR(60)  NOT NULL,
  email             VARCHAR(190) NOT NULL,
  password_hash     VARCHAR(255) NOT NULL,
  role              ENUM('patient','admin') NOT NULL DEFAULT 'patient',
  status            ENUM('active','suspended','deleted') NOT NULL DEFAULT 'active',
  email_verified_at DATETIME NULL,
  last_login_at     DATETIME NULL,
  failed_attempts   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until      DATETIME NULL,
  -- Incrémenté à chaque déconnexion, changement de mot de passe ou de statut :
  -- les jetons d'accès déjà émis deviennent immédiatement invalides.
  token_version     INT UNSIGNED NOT NULL DEFAULT 0,
  -- Compte jetable créé par le mode démonstration (voir demo_sessions).
  is_demo           TINYINT(1) NOT NULL DEFAULT 0,
  -- Mode de démonstration : libre (free) ou compte préconfiguré (quick).
  demo_mode         ENUM('free','quick') NULL DEFAULT NULL,
  -- Compte modèle de démonstration : jamais connecté, copié à chaque accès rapide.
  is_demo_template  TINYINT(1) NOT NULL DEFAULT 0,
  -- Double authentification TOTP : secret chiffré, date d'activation.
  totp_secret       VARCHAR(255) NULL,
  totp_enabled_at   DATETIME NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at        DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 1.b email_verification_tokens — preuve de possession de l'adresse email
-- -----------------------------------------------------------------------------
CREATE TABLE email_verification_tokens (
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

-- -----------------------------------------------------------------------------
-- 2. refresh_tokens — révocation réelle de la session
-- -----------------------------------------------------------------------------
CREATE TABLE refresh_tokens (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  user_agent  VARCHAR(255) NULL,
  ip_hash     CHAR(64) NULL,
  expires_at  DATETIME NOT NULL,
  revoked_at  DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_refresh_hash (token_hash),
  KEY idx_refresh_user (user_id, expires_at),
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 2 quater. demo_sessions — sessions de démonstration éphémères
-- -----------------------------------------------------------------------------
CREATE TABLE demo_sessions (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  mode        ENUM('free','quick') NOT NULL DEFAULT 'free',
  expires_at  DATETIME NOT NULL,
  revoked_at  DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_demo_user (user_id, expires_at),
  KEY idx_demo_expiry (expires_at),
  CONSTRAINT fk_demo_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 2 bis. rate_limits — compteurs partagés entre instances (pas en mémoire)
-- -----------------------------------------------------------------------------
CREATE TABLE rate_limits (
  rate_key      VARCHAR(191) NOT NULL,
  window_start  DATETIME(3) NOT NULL,
  hits          INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (rate_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 2 ter. mfa_recovery_codes — codes de secours à usage unique (hachés)
-- -----------------------------------------------------------------------------
CREATE TABLE mfa_recovery_codes (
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

-- -----------------------------------------------------------------------------
-- 3. password_reset_tokens
-- -----------------------------------------------------------------------------
CREATE TABLE password_reset_tokens (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reset_hash (token_hash),
  KEY idx_reset_user (user_id, expires_at),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 4. invitations — inscription fermée
-- -----------------------------------------------------------------------------
CREATE TABLE invitations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email       VARCHAR(190) NULL,
  code_hash   CHAR(64) NOT NULL,
  created_by  BIGINT UNSIGNED NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_invitation_code (code_hash),
  KEY idx_invitation_email (email),
  CONSTRAINT fk_invitation_creator FOREIGN KEY (created_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 5. consents — preuve d'acceptation, versionnée
-- -----------------------------------------------------------------------------
CREATE TABLE consents (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           BIGINT UNSIGNED NOT NULL,
  document_type     ENUM('medical_disclaimer','privacy_policy','terms') NOT NULL,
  document_version  VARCHAR(20) NOT NULL,
  accepted_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_hash           CHAR(64) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_consent (user_id, document_type, document_version),
  CONSTRAINT fk_consent_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 6. conversations
-- -----------------------------------------------------------------------------
CREATE TABLE conversations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  title       VARCHAR(512) NOT NULL DEFAULT 'Nouvelle conversation',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_conversation_user (user_id, updated_at DESC),
  CONSTRAINT fk_conversation_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 7. messages
-- -----------------------------------------------------------------------------
CREATE TABLE messages (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id    BIGINT UNSIGNED NOT NULL,
  request_id         CHAR(36) NULL,
  client_message_id  VARCHAR(64) NULL,
  role               ENUM('user','assistant','system') NOT NULL,
  content            MEDIUMTEXT NOT NULL,
  status             ENUM('ok','error','blocked') NOT NULL DEFAULT 'ok',
  urgency            ENUM('none','information','consultation','urgent','emergency')
                       NOT NULL DEFAULT 'none',
  model              VARCHAR(64) NULL,
  prompt_version     VARCHAR(32) NULL,
  tokens_in          INT UNSIGNED NULL,
  tokens_out         INT UNSIGNED NULL,
  latency_ms         INT UNSIGNED NULL,
  safety_flags       JSON NULL,
  metadata           JSON NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_message_client (conversation_id, client_message_id),
  KEY idx_message_conversation (conversation_id, created_at),
  KEY idx_message_request (request_id),
  CONSTRAINT fk_message_conversation FOREIGN KEY (conversation_id)
    REFERENCES conversations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 8. sources — corpus médical
-- -----------------------------------------------------------------------------
CREATE TABLE sources (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title              VARCHAR(255) NOT NULL,
  publisher          VARCHAR(120) NOT NULL,
  url                TEXT NOT NULL,
  category           VARCHAR(60) NOT NULL,
  language           CHAR(2) NOT NULL DEFAULT 'fr',
  version            VARCHAR(20) NULL,
  license            VARCHAR(80) NULL,
  checksum           CHAR(64) NULL,
  validation_status  ENUM('draft','reviewed','approved','retired')
                       NOT NULL DEFAULT 'draft',
  reviewer           VARCHAR(120) NULL,
  reviewed_at        DATETIME NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_source_checksum (checksum),
  KEY idx_source_category (category, validation_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 9. message_sources — citations [S1], [S2]...
-- -----------------------------------------------------------------------------
CREATE TABLE message_sources (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  message_id      BIGINT UNSIGNED NOT NULL,
  source_id       BIGINT UNSIGNED NOT NULL,
  citation_label  VARCHAR(16) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_message_source (message_id, source_id),
  UNIQUE KEY uq_message_label  (message_id, citation_label),
  KEY idx_message_source_source (source_id),
  CONSTRAINT fk_ms_message FOREIGN KEY (message_id)
    REFERENCES messages (id) ON DELETE CASCADE,
  CONSTRAINT fk_ms_source FOREIGN KEY (source_id)
    REFERENCES sources (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 10. feedback
-- -----------------------------------------------------------------------------
CREATE TABLE feedback (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  message_id  BIGINT UNSIGNED NOT NULL,
  rating      ENUM('helpful','not_helpful') NOT NULL,
  comment     TEXT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_feedback (user_id, message_id),
  KEY idx_feedback_message (message_id),
  CONSTRAINT fk_feedback_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_feedback_message FOREIGN KEY (message_id)
    REFERENCES messages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 11. usage_limits — quota quotidien
-- -----------------------------------------------------------------------------
CREATE TABLE usage_limits (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        BIGINT UNSIGNED NOT NULL,
  period_date    DATE NOT NULL,
  request_count  INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usage (user_id, period_date),
  CONSTRAINT fk_usage_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 12. emergency_events — trace des alertes, sans contenu médical
-- -----------------------------------------------------------------------------
CREATE TABLE emergency_events (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          BIGINT UNSIGNED NOT NULL,
  conversation_id  BIGINT UNSIGNED NULL,
  message_id       BIGINT UNSIGNED NULL,
  level            ENUM('urgent','emergency') NOT NULL,
  rules_triggered  JSON NULL,
  shown_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_emergency_user (user_id, shown_at),
  CONSTRAINT fk_emergency_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_emergency_conversation FOREIGN KEY (conversation_id)
    REFERENCES conversations (id) ON DELETE SET NULL,
  CONSTRAINT fk_emergency_message FOREIGN KEY (message_id)
    REFERENCES messages (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 13. audit_logs — actions techniques, jamais de contenu médical
-- -----------------------------------------------------------------------------
CREATE TABLE audit_logs (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id       BIGINT UNSIGNED NULL,
  action         VARCHAR(64) NOT NULL,
  resource_type  VARCHAR(64) NULL,
  resource_id    BIGINT UNSIGNED NULL,
  ip_hash        CHAR(64) NULL,
  metadata       JSON NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_created (created_at),
  KEY idx_audit_actor (actor_id, created_at),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 14. app_config — configuration sans redéploiement
-- -----------------------------------------------------------------------------
CREATE TABLE app_config (
  config_key    VARCHAR(64) NOT NULL,
  config_value  JSON NOT NULL,
  description   VARCHAR(255) NULL,
  updated_by    BIGINT UNSIGNED NULL,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (config_key),
  CONSTRAINT fk_config_user FOREIGN KEY (updated_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- Configuration initiale
-- -----------------------------------------------------------------------------
INSERT INTO app_config (config_key, config_value, description) VALUES
  ('ai_enabled',            'true',  'Interrupteur général du chatbot'),
  ('ai_mode',               '"simulated"', 'Mode du chat : simulated ou real'),
  ('ai_model',              'null',  'Modèle retenu (D1) — null tant que non tranché'),
  ('ai_temperature',        '0.2',   'Température de génération'),
  ('daily_question_quota',  '20',    'Questions par utilisateur et par jour'),
  ('max_users',             '3',     'Nombre de comptes du pilote'),
  ('emergency_numbers',     '["SAMU : 185", "Pompiers : 180", "Police : 110", "Gendarmerie : 170"]', 'Numéros d''urgence — Côte d''Ivoire (D7)'),
  ('prompt_version',        '"1.0.0"', 'Version du prompt système en production');

-- -----------------------------------------------------------------------------
-- Vérification
-- -----------------------------------------------------------------------------
-- SELECT COUNT(*) AS tables_creees
-- FROM information_schema.tables
-- WHERE table_schema = 'mediassist';
-- Attendu : 17
