# 10 — Document de présentation de l'idée

| Champ | Valeur |
|---|---|
| Projet | **MediAssist** |
| Nature | Chatbot mobile d'information et d'orientation en santé |
| Version du document | 1.0 |
| Date | 21 novembre 2026 |
| Statut | Phase 1 validée, phase 2 en cours de clôture |
| Périmètre | Pilote — 3 utilisateurs |

---

## 1. En une phrase

MediAssist aide les patients à comprendre une maladie, un symptôme ou une mesure de prévention en
langage simple, et leur indique quand consulter — sans jamais poser de diagnostic ni prescrire.

## 2. Le problème

Trois constats simples :

1. **L'information médicale est difficile à comprendre.** Les termes techniques, les ordonnances et
   les explications rapides en consultation laissent souvent le patient sans réponse.
2. **L'accès au soignant est limité.** Attente, coût du transport, éloignement, horaires : beaucoup
   de questions restent sans réponse jusqu'à ce qu'elles deviennent inquiétantes.
3. **Internet ne protège pas.** Les forums et les moteurs de recherche mélangent témoignages,
   publicité et contenus faux, sans dire quand une situation est urgente.

Résultat : des patients qui s'inquiètent inutilement, ou qui attendent trop longtemps.

## 3. La solution

Une application mobile dans laquelle l'utilisateur écrit sa question en français courant et reçoit :

- une explication **vulgarisée** de la maladie ou du symptôme ;
- des **possibilités générales**, présentées comme telles — jamais un diagnostic ;
- des informations de **prévention** ;
- une indication claire de **quand consulter** ;
- une **alerte immédiate** si des signes graves sont détectés ;
- les **sources** utilisées, quand elles existent ;
- un **avertissement** rappelant que l'outil ne remplace pas un professionnel.

## 4. Pour qui

| Public | Besoin |
|---|---|
| Personne qui découvre un symptôme | Comprendre sans paniquer, savoir si consulter |
| Personne qui suit une maladie chronique | Comprendre sa maladie et son suivi |
| Parent ou proche aidant | Obtenir une orientation prudente pour un tiers |
| Personne éloignée d'un professionnel | Être orientée vers la bonne ressource |

**Pilote :** 3 utilisateurs majeurs, sur invitation, avec un accompagnement rapproché.

## 5. Ce que MediAssist n'est pas

- Ce n'est pas un médecin et il ne pose pas de diagnostic.
- Il ne prescrit pas, ne renouvelle pas et n'arrête pas un médicament.
- Il ne calcule pas de posologie.
- Il ne lit pas d'image médicale et n'interprète pas un résultat d'examen.
- Il ne garantit pas détecter toutes les urgences.
- Il ne remplace ni une consultation, ni un service d'urgence.

## 6. Comment ça marche

```
L'utilisateur pose sa question
        ↓
Vérifications : compte, droits, quota, format
        ↓
Détection des signaux d'urgence (règles, pas l'IA)
        ↓
Recherche dans un corpus médical sélectionné
        ↓
Génération d'une réponse encadrée par un prompt strict
        ↓
Contrôle de la réponse (pas de diagnostic, pas de posologie, pas d'URL inventée)
        ↓
Affichage : explication, sources, avertissement, orientation
```

Le backend Express est le point d'entrée unique. Le service Python porte le traitement IA et les
garde-fous. Le mobile ne détient aucune clé.

## 7. Ce qui différencie

| Critère | MediAssist |
|---|---|
| Réponses vulgarisées | Oui, structurées en sections courtes |
| Diagnostic | Jamais |
| Posologie | Jamais |
| Détection d'urgence | Règles déterministes, indépendantes du modèle |
| Sources | Affichées et vérifiables, jamais inventées |
| Limites | Explicites à chaque réponse |
| Données | Minimisées, 3 comptes, accès maîtrisé |

## 8. Où en est le projet

- **Phase 1 — validée.** Problème, cible, périmètre médical, MVP, risques et faisabilité sont définis.
- **Phase 2 — en clôture.** Cahier des charges, user stories, architecture, base de données, API,
  sécurité, tests et planning sont écrits. Restent les maquettes finales, deux décisions techniques
  et la relecture médicale du jeu d'or.
- **Phase 3 — non démarrée.** Le développement suit un plan en 5 jalons sur 8 semaines.

## 9. Ce qui est demandé

Selon l'interlocuteur :

- **Validation** du positionnement et du périmètre par un professionnel de santé.
- **Accord** pour un pilote de 3 utilisateurs et relecture du jeu de 50 questions.
- **Aide** sur l'hébergement ou l'accès à un fournisseur d'IA compatible avec des données de santé.

## 10. Documents de référence

| Sujet | Fichier |
|---|---|
| Cadrage complet | `docs/01-cadrage.md` |
| Cahier des charges | `docs/02-cahier-des-charges.md` |
| Architecture | `docs/03-architecture.md` |
| Modèle de données | `docs/04-modele-donnees.md` |
| API | `docs/05-api.md` |
| IA et sécurité | `docs/06-ia-securite.md` |
| Tests | `docs/07-tests.md` |
| Planning | `docs/09-roadmap.md` |
