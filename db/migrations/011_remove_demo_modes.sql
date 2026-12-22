-- =============================================================================
-- 011_remove_demo_modes.sql — une seule démonstration (accès rapide)
--
-- Le mode « démo libre » est supprimé : seule la copie du compte modèle
-- préconfiguré subsiste. Les sessions jetables existantes (comptes non modèles,
-- libres ou copies d'accès rapide) sont supprimées ; la session suivante recrée
-- une copie propre. Les colonnes de mode, devenues inutiles, sont retirées.
--
-- Idempotente : chaque colonne n'est supprimée que si elle existe.
-- =============================================================================

DELETE FROM users
WHERE is_demo = 1 AND is_demo_template = 0;

SET @has_demo_mode := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'demo_mode'
);
SET @sql := IF(
  @has_demo_mode > 0,
  'ALTER TABLE users DROP COLUMN demo_mode',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_session_mode := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'demo_sessions'
    AND column_name = 'mode'
);
SET @sql := IF(
  @has_session_mode > 0,
  'ALTER TABLE demo_sessions DROP COLUMN mode',
  'DO 0'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
