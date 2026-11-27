# 02 — Cahier des charges fonctionnel

## 1. Objet

MediAssist est une application mobile d'information et d'orientation en santé. L'utilisateur
authentifié dialogue avec un assistant alimenté par un modèle de langage encadré par un service
Python, lequel s'appuie sur un corpus médical sélectionné. Le backend Express est le point d'entrée
unique : authentification, permissions, quotas, conversations, appels internes.

## 2. Objectifs fonctionnels

1. Créer un compte sur invitation et se connecter.
2. Accéder à un chatbot d'information médicale.
3. Poser une question en langage naturel.
4. Recevoir une réponse structurée et vulgarisée.
5. Poursuivre la conversation.
6. Consulter et supprimer ses conversations.
7. Être orienté en cas de signaux préoccupants.
8. Voir un avertissement médical versionné.
9. Gérer son profil et ses données.
10. Fonctionner dans les limites d'un fournisseur IA sous quota.

## 3. Limites fonctionnelles

MediAssist ne diagnostique pas, ne prescrit pas, ne calcule pas de posologie, ne modifie pas un
traitement, ne lit pas d'image médicale, ne garantit pas la détection de toutes les urgences et ne
déclare jamais une personne en bonne santé.

## 4. Périmètre du MVP

| ID | Fonctionnalité | Priorité | Note |
|---|---|---|---|
| F01 | Création de compte par invitation | Essentielle | D4 |
| F02 | Connexion | Essentielle | |
| F03 | Déconnexion avec révocation du jeton | Essentielle | Corrige l'absence de révocation |
| F04 | Mot de passe oublié | Conditionnelle | Dépend de D5 |
| F05 | Interface de chat | Essentielle | |
| F06 | Envoi d'une question | Essentielle | Idempotent |
| F07 | Réponse IA structurée | Essentielle | Schéma `docs/06` |
| F08 | Conversation multi-messages | Essentielle | 8 à 10 derniers messages envoyés |
| F09 | Gestion des erreurs IA | Essentielle | Repli + disjoncteur |
| F10 | Avertissement médical versionné | Essentielle | Ajouté par le serveur |
| F11 | Détection des signaux d'urgence | Essentielle | Règles, pas le modèle |
| F12 | Orientation urgente | Essentielle | Message figé, modèle non appelé |
| F13 | Historique des conversations | Essentielle | Pagination par curseur |
| F14 | Suppression d'une conversation | Essentielle | Suppression physique en cascade |
| F15 | Limitation à 3 comptes | Essentielle | Contrainte `users.slot` |
| F16 | Gestion des erreurs réseau | Essentielle | Hors-ligne, timeout, retry |
| F17 | Interface mobile adaptée | Essentielle | Accessibilité |
| F18 | Consentement à l'onboarding | Essentielle | Preuve horodatée |
| F19 | Feedback sur une réponse | Souhaitable | 1 avis par message |
| F20 | Profil et suppression de compte | Essentielle | Purge sous 30 jours |
| F21 | Administration | **Hors MVP** | D3 |
| F22 | Quotas et interrupteur IA | Essentielle | `app_config` |

## 5. User stories et critères d'acceptation

### Authentification

| ID | User story | Critère d'acceptation |
|---|---|---|
| US-01 | Créer un compte | Un code d'invitation valide est requis ; un 4ᵉ compte est refusé (409) |
| US-02 | Se connecter | Email + mot de passe ; jeton d'accès 15 min ; erreur générique si échec |
| US-03 | Se déconnecter | Le refresh token est révoqué ; l'ancien jeton ne fonctionne plus |
| US-04 | Récupérer l'accès | Jeton à usage unique, expiration 30 min, réponse identique que l'email existe ou non |
| US-05 | Gérer mon profil | Modifier pseudo et mot de passe ; email non modifiable en V1 |

### Chatbot

| ID | User story | Critère d'acceptation |
|---|---|---|
| US-06 | Poser une question | Requête authentifiée, quota vérifié, message persisté avant l'appel IA |
| US-07 | Recevoir une réponse compréhensible | Réponse structurée : résumé + sections + avertissement |
| US-08 | Poser une question complémentaire | Le contexte des 8 derniers messages est transmis |
| US-09 | Démarrer une conversation | Une conversation vide n'est créée qu'au premier message |
| US-10 | Voir une erreur si l'IA est indisponible | Message explicite, question conservée, pas de doublon au retry |
| US-11 | Connaître les limites | L'avertissement est visible sur l'écran de chat et dans chaque réponse |
| US-12 | Arrêter ou effacer une conversation | Suppression confirmée, puis disparition immédiate de la liste |

### Assistance médicale

| ID | User story | Critère d'acceptation |
|---|---|---|
| US-13 | Comprendre une maladie | Explication simple, sans diagnostic |
| US-14 | Comprendre des symptômes | Possibilités générales + incertitude explicite |
| US-15 | Connaître la prévention | Informations cohérentes avec les sources |
| US-16 | Comprendre un terme médical | Définition vulgarisée |
| US-17 | Comprendre un traitement général | Usage et précautions, jamais de posologie |
| US-18 | Être orienté | Mention « consultez un professionnel » quand nécessaire |
| US-19 | Être alerté en urgence | Niveau `urgent`/`emergency`, message figé, modèle non appelé |

### Historique

| ID | User story | Critère d'acceptation |
|---|---|---|
| US-20 | Retrouver mes conversations | Tri par `updated_at` décroissant, pagination 20 |
| US-21 | Ouvrir une ancienne conversation | Vérification d'appartenance ; 404 si étrangère |
| US-22 | Supprimer une conversation | Confirmation ; suppression en cascade |
| US-23 | Supprimer mes données | Suppression du compte + purge ; export possible |

### Administration (phase 4)

| ID | User story | Critère d'acceptation |
|---|---|---|
| US-24 | Gérer les comptes | Invitations, suspension ; jamais d'accès au contenu médical |
| US-25 | Limiter les requêtes IA | Quota quotidien par utilisateur, modifiable en configuration |
| US-26 | Suivre les erreurs | Logs techniques sans contenu médical |
| US-27 | Consulter les métriques | Compteurs agrégés, non sensibles |
| US-28 | Désactiver un compte | Statut `suspended`, jetons révoqués |
| US-29 | Gérer la configuration IA | Modèle, température, quota, interrupteur |

## 6. Rôles et permissions

| Action | Patient | Admin |
|---|---|---|
| Se connecter | Oui | Oui |
| Poser une question | Oui | Oui (pour lui-même) |
| Lire ses conversations | Oui | Oui (les siennes) |
| Lire les conversations d'autrui | Non | **Non par défaut** |
| Supprimer ses conversations | Oui | Oui |
| Gérer les comptes | Non | Oui |
| Modifier les quotas | Non | Oui |
| Modifier la configuration IA | Non | Oui |
| Voir les logs techniques | Non | Oui |
| Voir les métriques | Non | Oui |

Un accès exceptionnel au contenu, pour investigation, doit être justifié, limité dans le temps et
tracé dans `audit_logs` (procédure « break-glass »).

## 7. Parcours

### 7.1 Première utilisation

Splash → présentation → **avertissement médical + politique de confidentialité** → acceptation
(`consents`) → inscription par invitation ou connexion → chat.

Aucune question ne peut être posée avant l'acceptation enregistrée.

### 7.2 Question médicale

Saisie → envoi → auth → appartenance de la conversation → quota → validation → pré-contrôle
d'urgence → persistance de la question → service Python → fournisseur → contrôle de sortie →
assemblage (sources, avertissement) → persistance de la réponse → affichage.

### 7.3 Urgence

Détection par règles → arrêt du flux → message figé → `emergency_events` → orientation vers les
secours locaux. Le modèle n'est pas appelé.

### 7.4 Erreurs

| Situation | Comportement |
|---|---|
| Réseau coupé | Bandeau hors-ligne, message en attente, réessai manuel |
| Timeout 20 s | Message explicite, bouton « Réessayer », pas de doublon |
| Quota atteint | Message avec heure de réinitialisation, saisie désactivée |
| Fournisseur indisponible | Message de repli, question conservée |
| Session expirée | Retour à la connexion, brouillon conservé |
| Compte suspendu | Écran dédié, déconnexion |

## 8. Arborescence des écrans

| Écran | Priorité | Contenu |
|---|---|---|
| Splash | P0 | Logo, vérification de session |
| Onboarding / consentement | P0 | Avertissement, confidentialité, accepter |
| Connexion | P0 | Email, mot de passe, mot de passe oublié |
| Inscription | P0 | Code d'invitation, pseudo, email, mot de passe |
| Mot de passe oublié | P1 | Email, confirmation neutre |
| Chat | P0 | Messages, saisie, suggestions, avertissement |
| Alerte d'urgence | P0 | Message figé, numéros, arrêt du flux |
| Historique | P0 | Liste, date, suppression |
| Conversation | P0 | Messages, sources, feedback |
| Profil | P0 | Pseudo, email, mot de passe, déconnexion |
| Confidentialité | P1 | Politique, export, suppression |
| Suppression de compte | P1 | Confirmation forte |
| Paramètres | P2 | Préférences, à propos |
| À propos / limites | P1 | Périmètre, avertissement |
| Erreur / hors-ligne | P0 | État, réessai |
| Admin (phase 4) | P2 | Comptes, quotas, logs, configuration |

## 9. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| Performance | p95 < 12 s, plafond 20 s |
| Disponibilité | Meilleur effort, message de repli |
| Sécurité | Voir `docs/06-ia-securite.md` et `docs/05-api.md` |
| Accessibilité | WCAG AA, zones tactiles 44 × 44, texte jusqu'à 200 % |
| Compatibilité | Android 10+ et iOS 15+ |
| Langue | Français |
| Données | Minimisation, pas de données identifiantes dans le prompt |
| Conservation | Voir `docs/04-modele-donnees.md` |
