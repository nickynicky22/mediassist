# Corpus documentaire

Ce dossier contient **25 fiches approuvées** qui alimentent le retrieval du service IA. Il ne
contient plus de brouillon : `drafts/` a été supprimé après la mise en place du corpus définitif.

Sans ce dossier, `/internal/v1/answer` renvoie `insufficient_sources` et un message de repli
prudent, sans appeler le fournisseur.

## Format

Un fichier JSON par fiche, à la racine du dossier :

```json
{
  "source_id": 12,
  "title": "Titre de la fiche",
  "publisher": "Organisation émettrice",
  "url": "https://exemple.org/document",
  "category": "paludisme",
  "language": "fr",
  "version": "2026-11",
  "license": "Licence de réutilisation",
  "validation_status": "approved",
  "reviewer": "Qui a relu",
  "reviewed_at": "2026-11-29",
  "notes": "Ce que la fiche est et n'est pas",
  "sections": [{ "heading": "Titre de section", "text": "Texte de la section." }]
}
```

## Règles

- `source_id` correspond à `sources.id` en base : c'est l'identifiant renvoyé à Express puis affiché
  comme citation. `db/migrations/002_sources.sql` crée ces lignes.
- Seuls les documents `validation_status = "approved"` et `language = "fr"` sont chargés.
- Le retrieval ne lit que les `*.json` à la racine de ce dossier.
- Un fichier invalide est ignoré et journalisé, sans interrompre le service.
- Les fichiers commençant par `_` sont ignorés.

## Provenance des fiches

Chaque fiche est une **reformulation fidèle** d'une source officielle, pas une citation mot pour
mot. Les sources utilisées sont l'Organisation mondiale de la Santé (fiches d'information en
français et Bureau régional pour l'Afrique) et le portail officiel du Gouvernement de Côte d'Ivoire.
La liste complète, avec la date de consultation et la nature de chaque fiche, est dans
`docs/22-corpus-medical.md`.

Les fiches ont été approuvées après contrôle éditorial : URL accessible, contenu correspondant,
données ivoiriennes cohérentes avec la source. **Ce contrôle n'est pas une relecture médicale par un
professionnel de santé** : avant une diffusion au-delà du pilote, un médecin doit relire les
25 fiches et mettre à jour `reviewer` / `reviewed_at`.

## Validateur

```bash
cd services/ai
python scripts/validate_corpus.py            # dossier par défaut
python scripts/validate_corpus.py --strict   # avertissements = échec
```

Le validateur ne modifie aucun fichier et n'approuve rien : il vérifie les champs requis, l'URL
https, la langue, les sections, les doublons de `source_id`, et exige `reviewer` + `reviewed_at`
ainsi qu'une licence confirmée pour tout document `approved`. Il tourne dans la CI.

## Mettre à jour une fiche

1. Corriger le JSON (contenu, version, `reviewed_at`).
2. Mettre à jour la ligne correspondante dans `db/migrations/003_*.sql` ou une nouvelle migration si
   le titre, l'URL ou la licence change.
3. Relancer le validateur et `npm run db:migrate`.
4. Redémarrer le service IA : le corpus est relu à chaque question.
