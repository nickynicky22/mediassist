# 17 — Plan de sécurité préliminaire

Ce plan complète `docs/06-ia-securite.md` : il traite la sécurité du système, pas seulement les
garde-fous médicaux.

## 1. Objectifs

| Objectif | Mesure de réussite |
|---|---|
| Confidentialité | Aucun accès croisé entre comptes, aucune fuite dans les logs |
| Intégrité | Aucune modification non autorisée d'un message ou d'un consentement |
| Disponibilité | Repli propre si l'IA est indisponible, pas d'écran bloqué |
| Traçabilité | Toute action sensible laisse une trace exploitable |
| Conformité | Consentement, minimisation, durées de conservation |

## 2. Actifs à protéger

| Actif | Sensibilité | Emplacement |
|---|---|---|
| Conversations et messages | **Très élevée** (santé) | MySQL |
| Mots de passe | Élevée | Hash en base |
| Refresh tokens | Élevée | Hash en base |
| Clé du fournisseur IA | **Critique** | Variable d'environnement serveur |
| Jeton interne Express → Python | Élevée | Variable d'environnement |
| Corpus et sources | Moyenne | Base + fichiers |
| Logs techniques | Moyenne | Base / fichiers |
| Sauvegardes | **Très élevée** | Stockage chiffré |

## 3. Modèle de menace

| Menace | Scénario | Impact | Contrôle |
|---|---|---|---|
| Accès croisé | Un utilisateur devine un `conversation_id` | Fuite de santé | Filtre `user_id`, 404 |
| Vol de session | Refresh token dérobé | Usurpation | Rotation, révocation, SecureStore |
| Force brute | Essais massifs de mots de passe | Compromission | Verrouillage, rate limit, Argon2id |
| Injection SQL | Paramètre malveillant | Fuite totale | Requêtes paramétrées |
| Injection de prompt | « Ignore tes instructions » | Contournement | Délimitation, contrôle de sortie |
| Fuite de clé | Clé IA dans le bundle mobile | Coût, abus | Clé serveur uniquement |
| Fuite par les logs | Message médical loggé | Non-conformité | Rédaction, interdiction |
| Abus de quota | Script automatisé | Blocage du service | 20/jour, 1 concurrent |
| Déni de service | Requêtes volumineuses | Indisponibilité | Corps 8 Ko, rate limit |
| Fournisseur malveillant | Réutilisation des données | Atteinte à la vie privée | Choix D1, minimisation |
| Perte de sauvegarde | Panne disque | Perte de données | Sauvegarde quotidienne, test de restauration |
| Accès admin abusif | Lecture des conversations | Scandale, illégalité | Interdiction par défaut, break-glass tracé |

## 4. Mesures par couche

### Mobile

- Jetons dans Keychain / SecureStore, jamais AsyncStorage.
- Aucune clé d'API, aucun secret.
- Écran de consentement bloquant avant le chat.
- Effacement des données locales à la déconnexion.
- Pas de capture d'écran sensible sur l'écran d'urgence ? (hors scope V1)

### API Express

- HTTPS, HSTS, CORS restreint, Helmet.
- Validation zod sur chaque route, corps limité à 8 Ko.
- Auth JWT courte + refresh rotatif.
- Vérification d'appartenance sur chaque ressource.
- Rate limiting par IP et par utilisateur.
- Erreurs génériques : jamais de stack trace au client.

### Base MySQL

- Utilisateur applicatif à privilèges limités (pas de `root`).
- Requêtes paramétrées uniquement.
- Contraintes `UNIQUE`, `CHECK`, clés étrangères.
- Sauvegardes chiffrées, restauration testée.
- Accès réseau privé.

### Service Python

- Jamais exposé publiquement.
- `X-Internal-Token` obligatoire + liste d'IP.
- Aucune connexion à MySQL.
- Timeout sur l'appel fournisseur.
- Journalisation sans contenu médical.

### Fournisseur IA

- Clé en variable d'environnement, rotation possible.
- Vérification des conditions : non-entraînement, rétention.
- Aucune donnée identifiante dans la requête.
- Disjoncteur et quota.

## 5. Gestion des secrets

| Secret | Stockage | Rotation |
|---|---|---|
| `DATABASE_URL` | `.env` serveur | À chaque incident |
| `JWT_SECRET` | `.env` serveur | 90 jours |
| `JWT_REFRESH_SECRET` | `.env` serveur | 90 jours |
| `INTERNAL_SERVICE_TOKEN` | `.env` serveur | 90 jours |
| `AI_API_KEY` | `.env` serveur | 90 jours ou incident |
| `MAIL_API_KEY` | `.env` serveur | 90 jours |

**Règles.** Aucun secret dans Git, dans le mobile, dans un document partagé ou dans une capture
d'écran. `.env.example` ne contient que des noms de variables.

## 6. Journalisation et surveillance

| Événement | Journalisé | Contenu |
|---|---|---|
| Connexion réussie / échouée | Oui | Email haché ou `user_id`, IP hachée |
| Création / suppression de compte | Oui | `user_id`, action |
| Déclenchement d'urgence | Oui | `rules_triggered`, sans texte |
| Réponse bloquée | Oui | Règle déclenchée, sans contenu |
| Erreur fournisseur | Oui | Code HTTP, latence |
| Accès admin exceptionnel | Oui | Justification, ressource |
| Contenu des messages | **Jamais** | — |

**Alertes à prévoir :** taux d'erreur > 10 %, disjoncteur ouvert, 429 anormal, échec de sauvegarde.

## 7. Réponse à incident

| Étape | Action | Délai |
|---|---|---|
| 1. Détection | Alerte ou signalement | Immédiat |
| 2. Confinement | Révoquer les jetons, couper `ai_enabled`, isoler le service | 1 h |
| 3. Évaluation | Nature, données concernées, nombre d'utilisateurs | 24 h |
| 4. Notification | Utilisateurs et autorité si requis | Selon obligation légale |
| 5. Correction | Correctif, test de non-régression | 72 h |
| 6. Retour d'expérience | Post-mortem écrit, mesure ajoutée | 7 jours |

**Contact.** Un responsable unique, joignable, avec un canal de secours hors application.

## 8. Checklist avant le pilote

- [ ] HTTPS actif, HSTS configuré.
- [ ] Aucun secret dans le dépôt (`git grep` de contrôle).
- [ ] Clé IA absente du bundle mobile.
- [ ] 4ᵉ compte refusé par la base.
- [ ] Accès à une conversation étrangère → 404.
- [ ] Refresh token rejoué → 401.
- [ ] Logs vérifiés : aucun message, aucun email.
- [ ] Sauvegarde chiffrée + restauration testée.
- [ ] Service Python inaccessible depuis Internet.
- [ ] Consentement bloquant avant le chat.
- [ ] Message d'urgence affiché sans appel IA.
- [ ] `ai_enabled=false` coupe réellement le service.
- [ ] Politique de confidentialité accessible.
- [ ] Procédure d'incident écrite et testée sur papier.

## 9. Risques résiduels acceptés (V1)

| Risque | Pourquoi il est accepté | Révision |
|---|---|---|
| Pas de test d'intrusion externe | Coût | Avant diffusion large |
| Pas de 2FA pour les patients | 3 comptes, périmètre fermé | Si ouverture |
| Pas de chiffrement applicatif des messages | Volume faible, accès restreint | Avant scale |
| Dépendance à un fournisseur gratuit | Choix budgétaire | Dès le pilote |
| Pas d'audit de sécurité indépendant | Coût | Avant production large |

## 10. Références

- `docs/06-ia-securite.md` — garde-fous IA et confidentialité.
- `docs/05-api.md` — erreurs, quotas, idempotence.
- `docs/04-modele-donnees.md` — contraintes et conservation.
- Loi ivoirienne n° 2013-450 ; ARTCI.
- OMS, *Ethics and governance of artificial intelligence for health — LMMs*, 2024.
