-- =============================================================================
-- 006 — Inscription libre et suppression des comptes de démonstration
--
-- L'inscription n'est plus soumise à invitation ni à un plafond de comptes.
-- Les comptes de test créés par le seed et l'invitation de démonstration sont
-- supprimés (les conversations, messages, consentements, jetons et quotas
-- suivent par ON DELETE CASCADE).
--
-- Idempotente : un DELETE sans correspondance ne fait rien.
-- =============================================================================

DELETE FROM users
WHERE email IN (
  'admin@mediassist.local',
  'patient1@mediassist.local',
  'patient2@mediassist.local'
);

DELETE FROM invitations
WHERE code_hash = SHA2('MEDIASSIST-DEMO-2026', 256);

-- Réglage devenu sans objet : plus aucun plafond de comptes.
DELETE FROM app_config WHERE config_key = 'max_users';
