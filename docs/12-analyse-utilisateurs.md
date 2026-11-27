# 12 — Analyse des utilisateurs

> **Statut.** Cette analyse est fondée sur des hypothèses de conception, pas sur des entretiens
> réalisés. Les trois personas sont des archétypes, pas des personnes réelles. Cinq entretiens
> utilisateurs sont à mener avant le pilote ; le protocole est en fin de document.

## 1. Segments

| Segment | Poids estimé au pilote | Besoin dominant |
|---|---|---|
| Jeune adulte connecté, à l'aise avec le mobile | 1 utilisateur | Comprendre vite, sans jugement |
| Adulte avec maladie chronique | 1 utilisateur | Comprendre le suivi, poser des questions sans déranger |
| Parent / aidant | 1 utilisateur | Obtenir une orientation prudente pour un proche |

Le pilote ne cherche pas la représentativité : il cherche à vérifier que le parcours fonctionne et
que les limites sont comprises.

## 2. Personas

### Persona A — Awa, 24 ans, étudiante

- **Contexte.** Vit à Abidjan, smartphone Android d'entrée de gamme, forfait data limité, utilise
  surtout WhatsApp et TikTok.
- **Objectif.** Comprendre un symptôme qui l'inquiète sans en parler à son entourage.
- **Freins.** Crainte du jugement, méfiance envers les sites, peur de « déranger » un médecin.
- **Comportement actuel.** Tape sa question dans un moteur de recherche, lit trois résultats
  contradictoires, abandonne.
- **Ce qu'elle attend.** Une réponse courte, claire, rassurante sans être fausse, et une phrase
  explicite : « voici quand consulter ».
- **Risque.** Prendre la réponse pour un avis médical si les limites ne sont pas visibles.

### Persona B — Koffi, 47 ans, chauffeur, hypertendu

- **Contexte.** Suivi irrégulier, ordonnance souvent illisible, lit peu mais utilise la voix.
- **Objectif.** Comprendre sa maladie et savoir si un symptôme doit l'amener à consulter.
- **Freins.** Textes longs, jargon, petites polices, coût d'une consultation non urgente.
- **Ce qu'il attend.** Des phrases simples, un écran lisible, la possibilité d'écrire comme il parle.
- **Risque.** Arrêter ou modifier son traitement sur la base d'une réponse mal comprise.

### Persona C — Mariam, 33 ans, deux enfants

- **Contexte.** Gère la santé de la famille, consulte souvent pour les enfants, manque de temps.
- **Objectif.** Savoir rapidement si l'état d'un enfant justifie une consultation.
- **Freins.** Peur de minimiser un signe grave ; ne sait pas toujours quoi observer.
- **Ce qu'elle attend.** Une orientation prudente, des signes d'alerte concrets, pas de diagnostic.
- **Risque.** Sur-confiance dans une réponse rassurante.

## 3. Besoins priorisés (MoSCoW)

| Besoin | Priorité | Couvert par |
|---|---|---|
| Réponse compréhensible en français simple | Must | Prompt, design |
| Savoir quand consulter | Must | Sections + règles d'urgence |
| Alerte en cas de signe grave | Must | `docs/06-ia-securite.md` |
| Avertissement clair sur les limites | Must | Écran + chaque réponse |
| Confidentialité et contrôle de ses données | Must | 3 comptes, suppression, consentement |
| Retrouver ses échanges | Should | Historique |
| Signaler une mauvaise réponse | Should | Feedback |
| Sources consultables | Should | Table `sources` |
| Mode sombre | Could | Hors MVP |
| Synthèse de conversation | Won't (V1) | — |

## 4. Freins à l'usage et réponses

| Frein | Effet | Réponse de conception |
|---|---|---|
| Méfiance envers l'IA | Abandon | Avertissement visible, sources, ton prudent |
| Peur que les données soient lues | Non-usage | 3 comptes, pas d'admin sur le contenu, politique claire |
| Coût des données mobiles | Usage rare | Réponses courtes, pas d'images lourdes |
| Faible littératie numérique | Erreurs | Navigation simple, libellés explicites, gros boutons |
| Langue | Malentendus | Français simple, termes médicaux expliqués |
| Peur du jugement | Non-usage | Aucune donnée identifiante demandée |

## 5. Parcours émotionnel

| Étape | État | Risque | Réponse |
|---|---|---|---|
| Découverte du symptôme | Inquiétude | Chercher sur un forum | Accueil rassurant |
| Première question | Hésitation | Formuler trop peu | Suggestions de questions |
| Réponse | Soulagement ou confusion | Prendre pour un diagnostic | Avertissement + incertitude |
| Signal grave | Peur | Attendre la réponse du chat | Écran d'urgence immédiat |
| Retour plus tard | Méfiance | Ne pas retrouver l'échange | Historique simple |

## 6. Contexte d'usage

- Mobile Android majoritaire, écran 5,5 à 6,5 pouces.
- Connexion instable : l'application doit gérer le hors-ligne et le réessai.
- Usage fragmenté : quelques minutes, souvent le soir.
- Environnement bruyant : l'interface doit rester lisible sans son.
- Un seul pouce : les actions principales doivent être en bas de l'écran.

## 7. Accessibilité

- Texte minimum 16 px, mise à l'échelle jusqu'à 200 %.
- Zones tactiles ≥ 44 × 44.
- Contraste ≥ 4,5:1 (voir `docs/08-design-system.md`).
- Aucune information portée par la couleur seule.
- Libellés de boutons explicites, pas d'icône seule sans texte accessible.
- Messages d'erreur en langage courant.

## 8. Ce qu'il faut vérifier en entretien

1. Comment l'utilisateur formule-t-il sa question spontanément ?
2. Comprend-il la différence entre « information » et « diagnostic » ?
3. Que fait-il quand la réponse dit « je ne dispose pas de sources suffisantes » ?
4. Que fait-il quand l'IA est indisponible ?
5. Trouve-t-il l'historique sans aide ?
6. Comprend-il le message d'urgence et sait-il quoi faire ?
7. Quelles informations refuse-t-il de donner ?
8. Utiliserait-il l'outil pour un enfant ? Pour un parent ?
9. Combien de temps accepte-t-il d'attendre une réponse ?
10. Que faudrait-il pour qu'il fasse confiance ?

## 9. Protocole d'entretien (5 personnes, 20 minutes)

- 3 questions ouvertes sur le dernier problème de santé vécu.
- Démonstration de 3 écrans : chat, urgence, sources.
- 5 questions fermées sur la confiance et l'utilité.
- Aucune donnée de santé réelle collectée pendant l'entretien.

**Livrable attendu :** une synthèse de 2 pages, avec les citations marquantes et les 3 hypothèses
invalidées ou confirmées.

## 10. Limites de cette analyse

- Aucun entretien n'a encore été réalisé.
- Les personas ne remplacent pas des données terrain.
- Le pilote à 3 utilisateurs ne permet pas de généraliser.
- Les besoins des mineurs ne sont pas couverts (pilote réservé aux 18 ans et plus).
