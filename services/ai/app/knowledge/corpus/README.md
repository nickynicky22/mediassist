# Corpus documentaire — à fournir

Ce dossier est **volontairement vide** : aucun contenu médical n'est inventé ni livré par le code.
Tant qu'il est vide, `/internal/v1/answer` renvoie `insufficient_sources` et un message de repli
prudent, sans appeler le fournisseur.

## Ce qui doit être fourni

20 à 40 documents validés par un professionnel de santé, en français, au format JSON :

```json
{
  "source_id": 12,
  "title": "Titre exact du document",
  "publisher": "Organisation émettrice",
  "url": "https://exemple.org/document",
  "category": "paludisme",
  "language": "fr",
  "version": "2026-01",
  "license": "Licence de réutilisation",
  "validation_status": "approved",
  "reviewer": "Nom du relecteur",
  "reviewed_at": "2026-11-20",
  "sections": [
    { "heading": "Symptômes", "text": "Texte source, sans réécriture." }
  ]
}
```

## Règles

- `source_id` doit correspondre à `sources.id` en base : c'est l'identifiant renvoyé à Express.
- Seuls les documents `validation_status = "approved"` et `language = "fr"` sont chargés.
- Le retrieval ne lit que les `*.json` à la racine de ce dossier : `drafts/` n'est **jamais** chargé.
- Un fichier invalide est ignoré et journalisé, sans interrompre le service.
- Les fichiers commençant par `_` sont ignorés (brouillons, schémas).
- Ne jamais copier un texte sans vérifier sa licence et sans relecture professionnelle.

## Brouillons candidats

`drafts/` contient trois documents préparés depuis des pages publiques ivoiriennes (PNLP, ministère
de la Santé, portail du Gouvernement). Ils sont en `validation_status: "draft"` et ne seront ni
chargés ni cités tant qu'un professionnel de santé ne les a pas relus, complétés (licence,
`reviewer`, `reviewed_at`) puis déplacés à la racine avec le statut `approved`.

## Validateur

```bash
cd services/ai
python scripts/validate_corpus.py            # dossier par défaut, brouillons inclus
python scripts/validate_corpus.py --strict   # avertissements = échec
```

Le validateur ne modifie aucun fichier et n'approuve rien : il vérifie les champs requis, l'URL
https, la langue, les sections, les doublons de `source_id`, et exige `reviewer` + `reviewed_at`
ainsi qu'une licence confirmée pour tout document `approved`. Il tourne dans la CI.
