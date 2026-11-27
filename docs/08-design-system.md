# 08 — Design system

## 1. Principes

Rassurant, lisible, calme. Peu d'animations, beaucoup d'espace, aucune couleur utilisée seule pour
transmettre une information. Un écran doit rester compréhensible en noir et blanc.

## 2. Couleurs

| Token | Valeur | Usage | Contraste mesuré |
|---|---|---|---|
| `primary` | `#167D74` | Boutons, liens, accents | 4,97:1 sur blanc — AA |
| `primary-dark` | `#0F5F58` | Petits textes, libellés | 7,5:1 sur blanc — AAA |
| `primary-soft` | `#DCEFEA` | Surfaces secondaires, bulles assistant | 10,2:1 avec `text` |
| `background` | `#F5F7FA` | Fond d'écran | — |
| `surface` | `#FFFFFF` | Cartes, champs | — |
| `text` | `#253746` | Texte principal | 11,4:1 sur `background` |
| `text-muted` | `#5B6B7A` | Texte secondaire | À vérifier ≥ 4,5:1 |
| `danger` | `#B3261E` | Urgence, erreur | À vérifier ≥ 4,5:1 |
| `warning` | `#8A5A00` | Avertissement | À vérifier ≥ 4,5:1 |
| `info` | `#1D4E89` | Information | À vérifier ≥ 4,5:1 |
| `border` | `#D7DEE6` | Séparateurs | — |

**Règles.**

- Le vert `#167D74` sur `#F5F7FA` ne passe qu'à 4,63:1 : pour un petit texte, utiliser
  `primary-dark`.
- L'urgence ne doit jamais être signalée par la couleur seule : icône + titre + texte.
- Toute nouvelle couleur est vérifiée avant usage.

## 3. Typographie

| Token | Taille | Interligne | Usage |
|---|---|---|---|
| `display` | 28 | 34 | Titre d'écran d'accueil |
| `h1` | 22 | 28 | Titre d'écran |
| `h2` | 18 | 24 | Titre de section |
| `body` | 16 | 24 | Texte courant, messages |
| `caption` | 14 | 20 | Aides, dates, sources |
| `micro` | 12 | 16 | Badges uniquement |

Police : police système (San Francisco / Roboto) pour rester natif et léger. Aucune police
téléchargée en V1.

## 4. Espacement, rayons, élévation

| Token | Valeur |
|---|---|
| `space-1` | 4 |
| `space-2` | 8 |
| `space-3` | 12 |
| `space-4` | 16 |
| `space-5` | 24 |
| `space-6` | 32 |
| `radius-sm` | 8 |
| `radius-md` | 12 |
| `radius-lg` | 16 |
| `radius-full` | 999 |

Élévation : une seule ombre légère pour les cartes et la barre de saisie. Pas d'ombre sur les bulles.

## 5. Composants

### Bouton

| Variante | Fond | Texte | Usage |
|---|---|---|---|
| Primaire | `primary` | blanc | Action principale |
| Secondaire | transparent, bordure | `primary-dark` | Action secondaire |
| Danger | `danger` | blanc | Suppression |
| Désactivé | `#E3E8ED` | `#8A97A3` | Action indisponible |

Hauteur minimale 48, largeur minimale 44, rayon `radius-md`, état `pressed` = opacité 0,85.

### Champ de saisie

- Hauteur 48, rayon `radius-md`, bordure `border`.
- États : normal, focus (bordure `primary`), erreur (bordure `danger` + message), désactivé.
- Libellé toujours visible, jamais remplacé par le placeholder.
- Erreur annoncée par le lecteur d'écran.

### Bulle de message

| Type | Fond | Alignement | Particularité |
|---|---|---|---|
| Utilisateur | `primary` | droite | Texte blanc |
| Assistant | `surface` + bordure | gauche | Titre « MediAssist » + sections |
| Système | `primary-soft` | pleine largeur | Avertissement, information |

Chaque bulle assistant affiche : résumé, sections, sources (si présentes), bouton feedback.
Le lecteur d'écran annonce « Réponse de MediAssist » avant le contenu.

### Alerte

| Variante | Icône | Usage |
|---|---|---|
| Info | `i` | Précision, source |
| Avertissement | triangle | Limite médicale, incertitude |
| Urgence | croix | Signaux graves, secours |

L'alerte d'urgence est un **écran**, pas un toast : elle doit interrompre le flux.

### Autres

`Card` (surface, radius-md, padding 16) · `Badge` (statut, catégorie) · `Modal` (confirmation
destructive uniquement) · `Toast` (confirmation légère, 3 s) · `Skeleton` (chargement) ·
`EmptyState` (icône + phrase + action).

## 6. Avertissement médical

Composant persistant sous la zone de saisie :

> MediAssist informe et oriente. Il ne remplace pas un professionnel de santé.

Dans chaque réponse assistant, un pied de message :

> Cette réponse est informative et ne constitue pas un diagnostic. Consultez un professionnel de santé.

Le texte est **versionné** (`medical_disclaimer`, version `2026-11-01`) et fourni par le serveur.

## 7. États d'écran

| État | Rendu |
|---|---|
| Chargement | Skeleton de 3 bulles |
| Vide (historique) | « Aucune conversation » + bouton « Poser une question » |
| Erreur réseau | Bandeau + bouton « Réessayer » |
| Quota atteint | Message + heure de réinitialisation, saisie désactivée |
| Urgence | Écran plein, rouge, secours, sortie vers le chat |
| Compte suspendu | Écran dédié, déconnexion |

## 8. Accessibilité

- Zones tactiles ≥ 44 × 44.
- Taille de texte jusqu'à 200 % sans perte de contenu.
- Contraste ≥ 4,5:1 pour le texte, ≥ 3:1 pour les éléments graphiques.
- Libellés explicites pour tous les boutons icônes.
- Informations jamais portées par la couleur seule.
- Nouveaux messages annoncés (`accessibilityLiveRegion`).
- Navigation clavier / lecteur d'écran testée sur les écrans P0.
- Messages d'erreur compréhensibles, sans code technique.

## 9. Ton rédactionnel

- Phrases courtes, pas de jargon non expliqué.
- Toujours dire l'incertitude : « peut », « dans certains cas », « je ne peux pas confirmer ».
- Ne jamais rassurer à tort : « ce n'est rien » est interdit.
- Orienter sans dramatiser : « il est préférable de consulter ».
- Urgence : impératif clair, sans ambiguïté.
