-- =============================================================================
-- Utilisateur MySQL applicatif restreint
--
-- À exécuter une fois, par un compte administrateur de la base (et non par
-- l'API). L'application ne doit jamais tourner avec un compte capable de
-- modifier le schéma : une injection SQL devient alors une fuite de données,
-- pas une prise de contrôle de la base.
--
-- Remplacer le mot de passe avant exécution, puis le stocker dans le coffre
-- de secrets de la plateforme (variable DATABASE_URL du service API).
-- =============================================================================

-- 1. Compte applicatif : lecture/écriture de données uniquement.
CREATE USER IF NOT EXISTS 'mediassist_app'@'%'
  IDENTIFIED BY 'REMPLACER_PAR_UN_MOT_DE_PASSE_GENERE';

GRANT SELECT, INSERT, UPDATE, DELETE ON mediassist.* TO 'mediassist_app'@'%';

-- 2. Aucun droit de structure, de gestion des comptes ou de fichier.
REVOKE CREATE, ALTER, DROP, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW, TRIGGER,
       EXECUTE, EVENT, CREATE ROUTINE, ALTER ROUTINE
  ON mediassist.* FROM 'mediassist_app'@'%';
REVOKE GRANT OPTION ON mediassist.* FROM 'mediassist_app'@'%';

FLUSH PRIVILEGES;

-- 3. Vérification (doit renvoyer uniquement SELECT, INSERT, UPDATE, DELETE).
SHOW GRANTS FOR 'mediassist_app'@'%';

-- Les migrations sont exécutées avec un compte distinct, à privilèges élevés,
-- pendant une fenêtre de déploiement :
--   npm run db:migrate   (avec un compte administrateur)
