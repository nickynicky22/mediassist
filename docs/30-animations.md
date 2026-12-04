# 30 — Animations

Les animations sont là pour guider l'œil, pas pour occuper l'écran. Un seul
vocabulaire, un seul fichier de constantes : `apps/web/src/lib/motion.ts`.

## 1. Règles

| Règle | Valeur | Raison |
| --- | --- | --- |
| Durée | 220 – 460 ms | perceptible sans retarder l'action |
| Déplacement | 6 – 14 px | un souffle, jamais un glissement spectaculaire |
| Courbe | `cubic-bezier(0.22, 1, 0.36, 1)` | arrivée posée, départ rapide |
| Déclenchement | une fois (`once: true`) | rien ne rejoue au défilement inverse |
| Mouvement réduit | tout coupé | `useReducedMotion` + media query CSS |

Aucune animation ne porte d'information : le contenu est lisible sans elle.
Une entrée ne doit jamais laisser un bloc invisible (vérifié par un scénario
Playwright dédié avec `reducedMotion: "reduce"`).

## 2. Briques

- `Reveal` (`components/motion/Reveal.tsx`) — apparition au défilement, une
  seule fois, avec `as` pour conserver la sémantique (`section`, `figure`,
  `dl`, `li`…) ;
- `Stagger` / `StaggerItem` — cascade courte (55 ms d'écart) pour les listes :
  étapes de l'accueil, chiffres, documents de consentement, historique,
  conversations récentes ;
- `page-enter` (classe CSS) — entrée de page de 6 px pour les écrans sans
  JavaScript partagé : pages d'authentification, mentions légales ;
- `PageFrame` (`AppShell`) — changement d'écran dans l'espace connecté. Les
  fils d'une même conversation (`/app/chat/:id`) partagent la même clé : ouvrir
  un fil voisin ne remonte pas l'écran ;
- indicateur de navigation glissant (`layoutId="sidebar-active"`, ressort
  420/34) — le fond de l'onglet actif se déplace au lieu de clignoter ;
- `TypingIndicator` — trois points qui respirent pendant la préparation ;
- messages du chat — 8 à 10 px d'ascension à l'arrivée, 220 à 260 ms ;
- boutons — `motion-safe:active:scale-[0.99]` : un appui se sent, sans rebond.

## 3. Ce qui est volontairement exclu

- pas de parallaxe, pas de zoom, pas de rotation ;
- pas d'animation sur les tableaux, les formulaires au repos, ni les erreurs ;
- pas de compteur animé : un chiffre de santé ne doit pas « défiler » ;
- pas d'animation en boucle, sauf l'indicateur d'attente qui porte un état réel.

## 4. Vérifier

```bash
npm run typecheck -w @mediassist/web
npm test -w @mediassist/web          # 18 tests unitaires
npm run test:e2e -w @mediassist/web  # 12 scénarios, dont « mouvement réduit »
```

En cas de doute visuel : `prefers-reduced-motion` se simule dans l'onglet
Rendering des DevTools (« Emulate CSS media feature prefers-reduced-motion »).
