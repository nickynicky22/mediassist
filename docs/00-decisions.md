# Décisions du projet (ADR)

Chaque décision est numérotée, datée et doit être mise à jour dès qu'elle est tranchée.
Tant qu'une décision est « à trancher », le développement de la brique concernée ne commence pas.

Statuts : `à trancher` · `proposé` · `accepté` · `refusé` · `remplacé par Dx`

---

## D1 — Fournisseur d'IA

**Statut :** à trancher — **bloquant pour la phase 3**

**Contexte.** Le projet prévoit une API gratuite sous quota. Les conversations contiennent des
données de santé : le critère prix ne peut pas passer avant le critère données.

**Critères de choix, dans l'ordre :**

1. Non-entraînement sur les entrées (opt-out contractuel ou par défaut) et rétention courte documentée.
2. Quota gratuit ≥ 600 requêtes/mois (3 utilisateurs × 20 questions/jour × 30 jours, marge incluse).
3. Qualité du français et respect d'une sortie JSON stricte.
4. Limite de débit connue et comportement documenté en cas de dépassement (429).
5. Conditions d'utilisation autorisant un outil d'information santé.
6. Possibilité de désactiver la journalisation côté fournisseur.

**Recommandation.** Retenir un fournisseur dont les conditions interdisent l'entraînement sur les
données envoyées, et documenter ce point dans la politique de confidentialité. Si aucun fournisseur
gratuit ne l'offre, réduire le périmètre (pas de pilote réel) ou passer sur un palier payant minimal.

**Conséquence si non tranchée.** Le service Python peut être codé et testé, mais pas activé sur des
questions réelles : sans clé ni corpus approuvé, `AI_PROVIDER=disabled` et le chat reste en mode
`simulated` avec un repli prudent. La faisabilité médicale reste conditionnelle.

**État du code (2026-11-28).** Le service FastAPI est livré : endpoint interne authentifié,
retrieval, prompt versionné, adaptateur `openai_compatible`, contrôle de sortie et repli sûr. Il ne
manque que la clé, le modèle et le corpus relu.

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

**Statut :** accepté — API livrée, interface graphique en phase 4

**Contexte.** Les routes admin existent et sont utiles au pilote pour créer les invitations,
suspendre un compte et suivre l'usage, même sans interface dédiée.

**Décision.** Les routes `/admin/*` sont livrées et protégées par le rôle `admin`. Elles ne
exposent aucun contenu médical : comptes, invitations, statuts, métriques, consommation, audit et
configuration IA uniquement. L'interface graphique reste en phase 4 ; l'API peut être utilisée avec
un client HTTP ou `curl`.

**Conséquence.** US-24 à US-29 côté API sont couvertes ; l'écran d'administration reste à faire.
L'administration ne doit jamais donner accès au contenu médical des utilisateurs.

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

**Statut :** à trancher

**Contexte.** Un message d'urgence sans numéro local n'oriente vers rien.

**Recommandation.** Français uniquement en V1. Pays du pilote à confirmer (Côte d'Ivoire
probable). Les numéros sont stockés dans `app_config` (`emergency_numbers`), **jamais** codés en dur,
et vérifiés avant chaque mise en production.

**Conséquence.** Le message d'urgence doit rester compréhensible même si aucun numéro n'est configuré
(« contactez les secours de votre pays »).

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
