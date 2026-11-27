# 18 — Wireframes, maquettes et prototype

## 1. Livrables visuels

| Livrable | Fichier | Nature |
|---|---|---|
| Wireframes | `design/wireframes.html` | Basse fidélité, 7 écrans, structure seule |
| Maquettes | `design/maquettes.html` | Haute fidélité, tokens du design system |
| Prototype | `design/prototype.html` | Interactif : navigation, envoi, urgence |
| Tokens et composants | `docs/08-design-system.md` | Référence de style |
| Feuille de style | `design/styles.css` | Styles partagés |

**Comment les ouvrir.** Ouvrir les fichiers HTML dans un navigateur, ou servir le dossier :
`python -m http.server 4321 --directory design` puis `http://localhost:4321/maquettes.html`.

⚠️ Les contenus médicaux affichés dans les maquettes sont des **placeholders de démonstration**.
Ils ne sont pas validés et ne doivent pas être réutilisés comme réponses.

## 2. Écrans couverts

| # | Écran | Priorité | Objectif | Wireframe | Maquette | Prototype |
|---|---|---|---|---|---|---|
| 1 | Onboarding / consentement | P0 | Obtenir une acceptation éclairée | Oui | Oui | Partiel (connexion directe) |
| 2 | Connexion | P0 | Accéder à son compte | Oui | Oui | Oui |
| 3 | Chat | P0 | Poser une question | Oui | Oui | Oui |
| 4 | Réponse détaillée | P0 | Lire, vérifier les sources | Oui | Oui | Partiel (réponse simple) |
| 5 | Alerte d'urgence | P0 | Interrompre et orienter | Oui | Oui | Oui |
| 6 | Historique | P0 | Retrouver et supprimer | Oui | Oui | Oui |
| 7 | Profil | P0 | Gérer compte et données | Oui | Oui | Oui |

**Non couverts en V1 :** mot de passe oublié, paramètres, à propos, administration. Ils sont décrits
dans `docs/02-cahier-des-charges.md` mais leurs maquettes sont reportées.

## 3. Spécification par écran

### 3.1 Onboarding et consentement

- **Objectif.** L'utilisateur comprend ce que fait MediAssist et ce qu'il ne fait pas, puis accepte.
- **Éléments.** Titre, phrase de positionnement, encart d'avertissement, lien politique, case à
  cocher, bouton principal.
- **Règle.** Le bouton reste désactivé tant que la case n'est pas cochée.
- **État d'erreur.** Si l'acceptation échoue côté serveur : message « Réessayer », pas de passage.
- **Navigation.** Vers connexion / inscription.

### 3.2 Connexion

- **Objectif.** Ouvrir une session en deux champs.
- **Éléments.** Email, mot de passe, afficher/masquer, mot de passe oublié, bouton, accès invitation.
- **Erreurs.** Message générique « Email ou mot de passe incorrect » ; verrouillage après 5 échecs.
- **Navigation.** Vers chat, ou mot de passe oublié.

### 3.3 Chat

- **Objectif.** Poser une question et comprendre la réponse.
- **Éléments.** En-tête, fil de messages, suggestions de départ, zone de saisie, avertissement
  permanent, bouton nouvelle conversation.
- **États.** Vide (suggestions), chargement (3 points), erreur (bandeau + réessai), quota atteint
  (saisie désactivée + heure), hors-ligne.
- **Règles.** Saisie 2 à 2 000 caractères ; envoi idempotent ; l'urgence bascule sur l'écran 5.

### 3.4 Réponse détaillée

- **Objectif.** Lire une réponse structurée et vérifier ses sources.
- **Éléments.** Résumé, 2 à 4 sections, bloc sources `[S1]`, avertissement versionné, feedback.
- **Règles.** Les sources viennent du serveur ; aucune URL inventée ; le feedback est unique par
  message.
- **État particulier.** Sans source : le bloc affiche « Aucune source disponible » et le texte de
  repli.

### 3.5 Alerte d'urgence

- **Objectif.** Interrompre le flux et orienter immédiatement.
- **Éléments.** Icône, titre, explication, bouton d'appel, retour au chat, mention d'incertitude.
- **Règles.** Écran plein ; aucun message du modèle ; numéros issus de `app_config` ; événement
  enregistré dans `emergency_events`.
- **Attention.** Ne jamais écrire « vous êtes en danger » : l'outil ne peut pas le savoir. Le texte
  décrit un **signe potentiel**, pas un état.

### 3.6 Historique

- **Objectif.** Retrouver une conversation.
- **Éléments.** Liste triée par date, titre, extrait, nombre de messages, recherche (V2),
  suppression avec confirmation.
- **États.** Vide, chargement, erreur.
- **Règles.** Pagination par curseur ; 404 si conversation étrangère.

### 3.7 Profil

- **Objectif.** Gérer son compte et ses données.
- **Éléments.** Pseudo, email, mot de passe, confidentialité, export, suppression, déconnexion.
- **Règles.** Suppression avec mot de passe + « SUPPRIMER » ; export JSON ; déconnexion révoque le
  refresh token.

## 4. Conventions d'annotation

- Bloc plein = contenu définitif.
- Bloc pointillé (wireframes) = zone à spécifier.
- Trait gris = ligne de texte.
- Pastille verte = action principale.
- Pastille rouge = urgence ou action destructive.

## 5. Points à valider avant développement

| Point | Méthode |
|---|---|
| Lisibilité à 200 % | Test sur petit écran |
| Zones tactiles ≥ 44 × 44 | Mesure |
| Contraste des textes secondaires | Vérification WCAG |
| Compréhension de l'avertissement | 5 entretiens |
| Comportement de l'écran d'urgence | Test avec 3 utilisateurs |
| Navigation à un pouce | Test manuel |

## 6. Limites

- Les maquettes sont en HTML, pas dans Figma : elles ne sont pas éditables comme un fichier de
  design, mais elles sont versionnables et consultables partout.
- Le prototype ne simule ni l'authentification, ni la persistance, ni les appels réseau.
- Aucun test utilisateur n'a encore été mené sur ces écrans.
