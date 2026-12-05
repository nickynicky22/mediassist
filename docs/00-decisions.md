# Décisions du projet (ADR)

Chaque décision est numérotée, datée et doit être mise à jour dès qu'elle est tranchée.
Tant qu'une décision est « à trancher », le développement de la brique concernée ne commence pas.

Statuts : `à trancher` · `proposé` · `accepté` · `refusé` · `remplacé par Dx`

---

## D1 — Fournisseur d'IA

**Statut :** accepté le 2026-11-29 — **Groq**, mode réel activé en développement

**Contexte.** Le projet prévoit une API gratuite sous quota. Les conversations contiennent des
données de santé : le critère prix ne peut pas passer avant le critère données.

**Critères de choix, dans l'ordre :**

1. Non-entraînement sur les entrées (opt-out contractuel ou par défaut) et rétention courte documentée.
2. Quota gratuit ≥ 600 requêtes/mois (3 utilisateurs × 20 questions/jour × 30 jours, marge incluse).
3. Qualité du français et respect d'une sortie JSON stricte.
4. Limite de débit connue et comportement documenté en cas de dépassement (429).
5. Conditions d'utilisation autorisant un outil d'information santé.
6. Possibilité de désactiver la journalisation côté fournisseur.

**Décision.** Groq est retenu, via son API compatible OpenAI. Classement des candidats selon les
critères ci-dessus :

| Fournisseur | Non-entraînement | Quota gratuit | Remarque |
|---|---|---|---|
| **Groq (retenu)** | Oui, contrat de service : les entrées/sorties ne servent pas à entraîner | 1 000 requêtes/jour et 200 000 jetons/jour sur `openai/gpt-oss-120b` | Rétention nulle par défaut, journalisation d'erreurs ≤ 30 jours désactivable (ZDR) ; 429 documenté |
| Mistral | Oui sur l'offre payante, opt-out nécessaire en expérimentation | Variable | Repli possible, `https://api.mistral.ai/v1` |
| Google AI Studio | **Non** sur le palier gratuit (données utilisées pour améliorer les produits) | 20–1 500 requêtes/jour | Écarté : le critère données passe avant le prix |
| OpenRouter | Dépend du fournisseur amont | 50 requêtes/jour | Écarté : quota insuffisant et politique hétérogène |

**Ce que signifient les trois valeurs à fournir.**

- **Clé (`AI_PROVIDER_API_KEY`)** : secret créé dans la console Groq (`console.groq.com/keys`), à
  déposer dans `services/ai/.env`. Elle ne passe jamais par le frontend ni par le dépôt.
- **URL de base (`AI_PROVIDER_BASE_URL`)** : l'adresse de l'API compatible OpenAI,
  `https://api.groq.com/openai/v1`. C'est le préfixe auquel le service ajoute `/chat/completions`.
- **Modèle (`AI_MODEL`)** : l'identifiant exact du modèle chez ce fournisseur,
  `openai/gpt-oss-120b`. Il doit être autorisé pour la clé utilisée, sinon l'API renvoie 404.

**Mise en service (2026-11-29).** La clé a été déposée dans `services/ai/.env` (fichier ignoré par
git) et le mode réel est activé **uniquement sur la base de développement** :
`AI_PROVIDER=openai_compatible`, `ai_model=openai/gpt-oss-120b`, `ai_mode=real`. Le corpus compte
25 fiches approuvées, décrites dans `docs/22-corpus-medical.md`. Un appel réel a été vérifié :
réponse générée, deux sources OMS citées, citations contrôlées en base avant affichage.

**Conséquence.** La clé n'est jamais commitée, jamais transmise au frontend, jamais journalisée.
Une installation neuve reste sûre par défaut : `db/schema.sql` pose `ai_mode=simulated` et
`.env.example` pose `AI_PROVIDER=disabled`. Sans clé ou sans corpus, le service renvoie un repli
prudent au lieu d'inventer.

**État du code (2026-11-29).** Le service FastAPI est livré et testé : endpoint interne authentifié,
retrieval, prompt versionné, adaptateur `openai_compatible`, contrôle de sortie et repli sûr. Le
validateur de corpus refuse d'approuver un document à la place d'un relecteur.

**À faire avant production.** Faire relire les 25 fiches par un médecin (le contrôle actuel est
éditorial, pas clinique), puis rotation de la clé si elle a circulé hors du poste de développement.

---

## D2 — RAG dans le MVP

**Statut :** proposé — version minimale dans le MVP

**Contexte.** Le document initial présente le RAG tantôt comme optionnel, tantôt comme fortement
recommandé. Sans corpus, le modèle répond de mémoire et le risque d'hallucination augmente.

**Recommandation.** RAG minimal dès le MVP : 20 à 40 documents sélectionnés, recherche `FULLTEXT`
MySQL en français + dictionnaire de synonymes, 5 passages maximum, seuil de pertinence explicite.
Les embeddings sont reportés à la phase 3b, seulement si la qualité est insuffisante.

**Conséquence.** Le livrable « corpus médical » doit être produit avant les tests d'acceptation.

---

## D3 — Interface d'administration

**Statut :** accepté — API et interface graphique livrées

**Contexte.** Les routes admin existent et sont utiles au pilote pour créer les invitations,
suspendre un compte et suivre l'usage, même sans interface dédiée.

**Décision.** Les routes `/admin/*` sont livrées et protégées par le rôle `admin`. Elles ne
exposent aucun contenu médical : comptes, invitations, statuts, métriques, consommation, audit et
configuration IA uniquement. L'écran `/app/admin` (onglets Vue d'ensemble, Comptes, Assistant,
Journal) n'est visible que pour le rôle `admin` et redirige les autres comptes.

**Conséquence.** US-24 à US-29 sont couvertes côté API et interface. L'administration ne doit
jamais donner accès au contenu médical des utilisateurs, et l'écran n'affiche que des métadonnées.

---

## D4 — Mode d'inscription

**Statut :** proposé — invitations

**Contexte.** L'inscription publique plafonnée à 3 comptes est difficile à contrôler et ne laisse
aucune trace de qui a créé quel compte.

**Recommandation.** Inscription fermée. L'administrateur crée une invitation (`invitations`) avec un
code à usage unique, valable 7 jours. L'utilisateur crée son compte avec ce code. La base réserve un
`slot` entre 1 et 3 ; un 4ᵉ compte est refusé par contrainte, pas par un `if`.

---

## D5 — Emails transactionnels

**Statut :** à trancher — **bloquant pour US-04**

**Contexte.** « Mot de passe oublié » suppose l'envoi d'un email, mais aucun service d'email ne
figure dans l'architecture.

**Recommandation.** Ajouter un service transactionnel à palier gratuit (clé côté serveur
uniquement), utilisé pour : réinitialisation de mot de passe et, éventuellement, invitation.

**Alternative.** Retirer US-04 du MVP et prévoir une réinitialisation manuelle par l'administrateur.

**Conséquence.** Sans décision, la table `password_reset_tokens` reste inutilisée et l'écran
« mot de passe oublié » ne doit pas être livré.

---

## D6 — Streaming des réponses

**Statut :** proposé — non

**Contexte.** Le streaming améliore la perception de rapidité mais complique le contrôle de sortie :
on ne peut pas valider un texte qui s'affiche déjà.

**Recommandation.** Pas de streaming en V1. Indicateur de chargement progressif, timeout explicite
à 20 s, message de repli en cas d'échec. Le contrôle de sortie s'applique avant l'affichage.

---

## D7 — Pays, langue et numéros d'urgence

**Statut :** accepté le 2026-11-29 — Côte d'Ivoire, français

**Contexte.** Un message d'urgence sans numéro local n'oriente vers rien.

**Décision.** Pays du pilote : **Côte d'Ivoire**. Français uniquement en V1. Numéros retenus, à
partir des pages publiques du ministère ivoirien des Affaires étrangères et de l'opérateur
historique :

| Service | Numéro |
|---|---|
| SAMU | **185** |
| Sapeurs-pompiers | **180** |
| Police secours | **110** (également 111 et 170 selon les sources) |
| Gendarmerie | **170** |
| Défense nationale | 199 |

Sources : `diplomatie.gouv.ci/numeros-utiles`, page « Conseils aux voyageurs » du même ministère,
`orange.ci` (numéros utiles). Les listes publiques divergent sur 110/111/170 : les numéros sont donc
stockés dans `app_config` (`emergency_numbers`), **jamais codés en dur**, et doivent être revérifiés
auprès du SAMU et de l'ONPC avant chaque mise en production.

**Conséquence.** Le message d'urgence reste compréhensible si aucun numéro n'est configuré
(« contactez les secours de votre pays »). Le repérage automatique ne garantit pas la détection de
toutes les urgences.

---

## D8 — Conservation et base légale

**Statut :** à trancher avec le responsable du projet

**Contexte.** Les conversations sont des données de santé, donc des données sensibles.

**Recommandation.** Consentement explicite et horodaté (`consents`), politique de confidentialité
accessible avant la première question, durées de conservation de `docs/04-modele-donnees.md`.
Vérifier les obligations locales : en Côte d'Ivoire, loi n° 2013-450 et formalités ARTCI ; RGPD
si des utilisateurs européens sont concernés ; analyse d'impact avant toute diffusion large.

---

## D9 — Utilisateurs mineurs

**Statut :** proposé — pilote réservé aux 18 ans et plus

**Contexte.** Les règles de prudence sont renforcées pour les enfants, mais un mineur qui utilise
l'application pour lui-même n'est pas couvert par ces règles.

**Recommandation.** Conditions d'utilisation : 18 ans minimum pour le pilote. Les questions sur les
enfants restent autorisées (un parent interroge), avec un seuil d'orientation plus prudent.

---

## D10 — Place du service Python

**Statut :** proposé — architecture cible conservée, séquencement strict

**Contexte.** Quatre services pour trois utilisateurs, c'est lourd. Mais le service Python porte le
RAG, les garde-fous et l'abstraction du fournisseur : il a une raison d'exister.

**Recommandation.** Conserver l'architecture cible, mais construire dans cet ordre :
authentification + base + un endpoint `/chat` **simulé** (réponse fixe), puis le service Python avec
le RAG, puis le fournisseur réel. On ne commence jamais par l'IA.

**Conséquence.** Le mobile peut être développé et testé avant que le fournisseur IA soit choisi.

---

## D11 — Session web et protection CSRF

**Statut :** accepté le 2026-11-29

**Contexte.** Le refresh token stocké dans `localStorage` était exposé à toute faille XSS : une
seule injection permettait de rejouer la session pendant 30 jours.

**Décision.**

- Le refresh token est déposé dans un cookie `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`,
  `Secure` en production. Il n'apparaît plus dans le corps des réponses.
- L'access token reste en mémoire JavaScript (15 minutes) et n'est jamais persisté.
- Protection CSRF par double envoi : cookie lisible `mediassist_csrf` + en-tête `X-CSRF-Token` sur
  `/auth/refresh` et `/auth/logout` ; une origine étrangère est refusée quand `Origin` est présent.
- CORS avec `credentials: true` ; en production, `CORS_ORIGIN` doit contenir l'origine exacte du
  frontend, et le frontend et l'API doivent rester sur le même site (sous-domaines acceptés).

**Conséquence.** Une faille XSS ne donne plus un refresh token réutilisable. En contrepartie, le
déploiement doit servir le frontend et l'API sur le même site, sinon les cookies `SameSite=Strict` ne
seront pas envoyés.
