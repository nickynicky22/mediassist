-- =============================================================================
-- 010_demo_modes.sql — deux modes de démonstration (libre et compte démo)
--
-- `users.demo_mode` distingue une session libre (`free`) d'un compte de
-- démonstration préconfiguré (`quick`). `users.is_demo_template` marque le
-- compte modèle seedé, jamais connecté directement : chaque accès rapide en
-- crée une copie jetable isolée. `demo_sessions.mode` grave le mode dans la
-- session pour que le serveur vérifie qu'un jeton ne change jamais de mode.
--
-- Idempotente : chaque colonne n'est ajoutée que si elle manque.
-- =============================================================================

SET @has_demo_mode := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'demo_mode'
);
SET @sql := IF(
  @has_demo_mode = 0,
  'ALTER TABLE users ADD COLUMN demo_mode ENUM(''free'',''quick'') NULL DEFAULT NULL AFTER is_demo',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_demo_template := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'is_demo_template'
);
SET @sql := IF(
  @has_demo_template = 0,
  'ALTER TABLE users ADD COLUMN is_demo_template TINYINT(1) NOT NULL DEFAULT 0 AFTER demo_mode',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Les comptes de démonstration créés avant cette migration sont des comptes libres.
UPDATE users
SET demo_mode = 'free'
WHERE is_demo = 1 AND is_demo_template = 0 AND demo_mode IS NULL;

SET @has_session_mode := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'demo_sessions'
    AND column_name = 'mode'
);
SET @sql := IF(
  @has_session_mode = 0,
  'ALTER TABLE demo_sessions ADD COLUMN mode ENUM(''free'',''quick'') NOT NULL DEFAULT ''free'' AFTER user_id',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
