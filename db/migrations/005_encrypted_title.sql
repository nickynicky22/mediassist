-- =============================================================================
-- 005 — Titre de conversation chiffré
--
-- Le titre est chiffré avant écriture : sa forme base64url dépasse 120
-- caractères pour un titre de 60 caractères en clair.
--
-- Idempotente : MODIFY redéfinit la colonne, même si elle a déjà cette taille.
-- =============================================================================

ALTER TABLE conversations
  MODIFY title VARCHAR(512) NOT NULL DEFAULT 'Nouvelle conversation';
