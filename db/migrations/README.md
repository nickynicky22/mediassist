# Migrations SQL

`db/schema.sql` est la migration de référence `001_init`. Le script
`npm run db:migrate` la marque comme appliquée sur une base existante, ou
l'exécute si la base est vide.

Les évolutions suivantes sont des fichiers numérotés, appliqués une seule fois
dans l'ordre alphabétique :

```
002_add_index.sql
003_add_column.sql
```

Règles :

- ne jamais modifier une migration déjà appliquée ;
- une migration doit être idempotente autant que possible ;
- les valeurs d'application vont dans `app_config`, pas dans une migration ;
- les données de démonstration vont dans `npm run db:seed`.
