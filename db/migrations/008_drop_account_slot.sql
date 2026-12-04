-- =============================================================================
-- 008_drop_account_slot.sql — retrait du modèle « 3 comptes maximum »
--
-- La migration 006 a ouvert l'inscription libre et supprimé le réglage
-- `max_users`. Le schéma gardait pourtant `users.slot`, son index UNIQUE et sa
-- contrainte CHECK 1..3 : un vestige qui contredisait le comportement réel.
--
-- Aucune donnée n'est perdue : la colonne n'était renseignée que pour les
-- comptes de démonstration, supprimés par la migration 006 ; les comptes créés
-- depuis ont `slot = NULL`.
--
-- Idempotente : sur une base neuve, `db/schema.sql` ne crée déjà plus ces
-- objets, et chaque instruction est conditionnée à leur présence.
-- =============================================================================

SET @has_check = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND CONSTRAINT_NAME = 'chk_users_slot'
);
SET @sql = IF(@has_check > 0, 'ALTER TABLE users DROP CHECK chk_users_slot', 'DO 0');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_index = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND INDEX_NAME = 'uq_users_slot'
);
SET @sql = IF(@has_index > 0, 'ALTER TABLE users DROP INDEX uq_users_slot', 'DO 0');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_column = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'slot'
);
SET @sql = IF(@has_column > 0, 'ALTER TABLE users DROP COLUMN slot', 'DO 0');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
