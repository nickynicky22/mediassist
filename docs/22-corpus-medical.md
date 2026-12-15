# Corpus médical — contenu, provenance et limites

État au 2026-11-29. 25 fiches approuvées, 0 brouillon, 0 erreur de validation.

## 1. Ce qui est importé

| Élément | Valeur |
| --- | --- |
| Fiches | 25 fichiers JSON dans `services/ai/app/knowledge/corpus/` |
| Langue | français uniquement |
| Statut | `approved` pour les 25 |
| Référentiel en base | `db/migrations/002_sources.sql` (25 lignes `sources`, mêmes `source_id`) |
| Indexation | chargement au démarrage de chaque requête, découpage en passages de 350 mots |
| Retrieval | couverture pondérée par l'IDF, racinisation légère du français, bonus de titre plafonné, seuil 0,25, 5 passages, une citation par source |
| Citation | `[S1]`…`[S5]` produits par le service, vérifiés en base par Express avant affichage |

Le retrieval ne lit que la racine du dossier : un fichier placé dans un sous-dossier n'est jamais
chargé. Un document non `approved` est ignoré silencieusement.

## 2. Les 25 fiches

| Id | Fiche | Catégorie | Source |
| --- | --- | --- | --- |
| 1 | Paludisme : transmission et symptômes | paludisme | OMS — fiche Paludisme |
| 2 | Paludisme : reconnaître les signes graves | paludisme | OMS — fiche Paludisme |
| 3 | Paludisme : prévention | paludisme | OMS — fiche Paludisme |
| 4 | Paludisme : diagnostic et traitement | paludisme | OMS — fiche Paludisme |
| 5 | Paludisme en Côte d'Ivoire : ce qui est gratuit | paludisme | Portail du Gouvernement de Côte d'Ivoire |
| 6 | Vaccin antipaludique : calendrier et cibles | vaccination | OMS Afrique — introduction du vaccin en Côte d'Ivoire |
| 7 | PEV : gratuité et maladies ciblées | vaccination | Portail du Gouvernement de Côte d'Ivoire |
| 8 | Diarrhée : reconnaître et réhydrater | diarrhée | OMS — maladies diarrhéiques |
| 9 | Diarrhée : zinc et alimentation | diarrhée | OMS — maladies diarrhéiques |
| 10 | Diarrhée : prévention | diarrhée | OMS — maladies diarrhéiques |
| 11 | Déshydratation : signes d'alerte | diarrhée | OMS — maladies diarrhéiques |
| 12 | Tuberculose : symptômes et transmission | tuberculose | OMS — fiche Tuberculose |
| 13 | Tuberculose : dépistage et traitement | tuberculose | OMS — fiche Tuberculose |
| 14 | Dengue : symptômes et signes d'alerte | dengue | OMS — fiche Dengue |
| 15 | Dengue : prévention | dengue | OMS — fiche Dengue |
| 16 | Rougeole : symptômes et complications | rougeole | OMS — fiche Rougeole |
| 17 | Rougeole : vaccination | rougeole | OMS — fiche Rougeole |
| 18 | Drépanocytose | drépanocytose | OMS — fiche Drépanocytose |
| 19 | Hypertension artérielle | hypertension | OMS — fiche Hypertension |
| 20 | Diabète | diabète | OMS — fiche Diabète |
| 21 | VIH : transmission, dépistage, traitement | vih | OMS — fiche VIH/sida |
| 22 | Alimentation du nourrisson | nutrition | OMS — alimentation du nourrisson et du jeune enfant |
| 23 | Pneumonie de l'enfant | pneumonie | OMS — fiche Pneumonie |
| 24 | Anémie | anémie | OMS — fiche Anémie |
| 25 | Vers intestinaux et déparasitage | parasites | OMS — helminthiases transmises par le sol |

Les URL exactes figurent dans chaque fichier JSON et dans `db/migrations/002_sources.sql`.

## 3. Comment les sources ont été vérifiées

Pour chaque fiche :

1. l'URL a été demandée et a répondu (HTTP 200, ou page officielle indexée avec son texte complet
   pour `gouv.ci`, qui bloque les requêtes automatisées) ;
2. le contenu de la fiche a été confronté au texte de la page : symptômes, signes d'alerte,
   chiffres et recommandations proviennent de la source, sans ajout ;
3. les données ivoiriennes (gratuité du diagnostic, vaccin antipaludique à 6/8/9/15 mois, gratuité
   du PEV) ont été recoupées avec le portail du Gouvernement et le bureau Afrique de l'OMS ;
4. la fiche a été marquée `approved` avec un `reviewer` explicite et une date.

## 4. Limites à connaître

- **Ce n'est pas une validation médicale.** L'approbation est un contrôle éditorial
  (source officielle, reformulation fidèle, cohérence), pas une relecture par un médecin. Avant une
  diffusion au-delà du pilote, un professionnel de santé doit relire les fiches et signer
  `reviewer` / `reviewed_at`.
- **Couverture partielle.** 25 fiches couvrent les motifs fréquents (paludisme, diarrhée,
  vaccination, santé de l'enfant, maladies chroniques courantes). Ce n'est pas une encyclopédie :
  une question hors corpus renvoie `insufficient_sources` et un message de repli, pas une invention.
- **Pas de posologie.** Les fiches citent les recommandations générales de l'OMS (par exemple le
  zinc 10 à 14 jours) mais ne calculent ni ne recommandent de dose pour un patient.
- **Source ivoirienne bloquante.** `gouv.ci` refuse les requêtes automatisées (403) ; la page a été
  vérifiée via son contenu indexé et sa présence officielle. Une revue manuelle dans un navigateur
  reste souhaitable avant production.

## 5. Vérifications exécutées

```bash
cd services/ai
python scripts/validate_corpus.py --strict     # approved=25, 0 erreur, 0 avertissement
python -m pytest -q                           # 38 tests, dont retrieval et garde-fous
npm run db:migrate                            # 002_sources appliquée
```

Test de bout en bout (API → service IA → fournisseur → MySQL) sur la question
« Mon enfant a de la fièvre et des frissons depuis deux jours, que faire ? » :
`ai_called=true`, deux sources OMS citées (`S1`, `S5`), citations vérifiées en base.

Recette dans le navigateur, compte `patient1@mediassist.local`, question « Quels sont les symptômes
du paludisme chez l'enfant ? » : réponse réelle (`model=openai/gpt-oss-120b`, `ai_called=true`,
1 144 jetons d'entrée, 533 de sortie), citations `[S2]` et `[S5]` affichées avec deux sources OMS
cliquables (`target=_blank`, ouverture de la fiche OMS vérifiée). Capture :
`docs/captures/sources-mode-reel.png`.

## 6. Dossier de relecture médicale

Le dossier imprimable remis à un médecin est généré depuis les fiches, pour ne jamais diverger du
corpus :

```bash
cd services/ai
python scripts/build_review_packet.py
```

Il produit `docs/relecture-medicale/dossier-relecture-medicale.html` : 30 pages A4, sans ressource
externe, prêtes à imprimer depuis un navigateur (Ctrl+P, marges par défaut, impression des fonds
activée pour les encadrés).

| Page | Contenu |
| --- | --- |
| 1 | Couverture : périmètre, ce qui est demandé, identité et signature du relecteur |
| 2–3 | Sommaire des 25 fiches avec cases V (validée) / C (à corriger) / R (à retirer) |
| 4–28 | Une fiche par page : métadonnées, texte, grille de relecture, lignes de correction |
| 29 | Grille de vigilance, nature des fiches, ce que la relecture ne couvre pas |
| 30 | Synthèse, avis général et signature |

Le dossier ne remplace pas la mise à jour du JSON : toute correction validée doit être reportée
dans la fiche puis le dossier régénéré.

## 7. Désactiver ou revenir en arrière

- Passer le chat en simulé : `ai_mode` = `"simulated"` dans `app_config` (ou via `/app/admin`).
- Couper le fournisseur : `AI_PROVIDER=disabled` dans `services/ai/.env`, puis redémarrer le service.
- Retirer une fiche : passer son `validation_status` à `retired`, ou déplacer le fichier hors du
  dossier, puis redémarrer le service IA.

## 8. Mode simulé : réponses locales et garde-fous

Quand `ai_mode` vaut `"simulated"` (valeur par défaut), l'API Express n'appelle aucun fournisseur
IA. Depuis cette version, elle ne renvoie plus un texte figé identique à chaque question : elle
répond à partir du même corpus approuvé.

| Élément | Comportement |
| --- | --- |
| Source des réponses | `apps/api/src/lib/local-knowledge.ts` lit les fiches `approved` du dossier `services/ai/app/knowledge/corpus` (variable `CORPUS_DIR` possible, sinon résolution depuis la racine du dépôt) |
| Sélection | Déterministe : couverture du titre et de la catégorie (forte), intertitres et texte plafonnés (faible), égalité tranchée par `source_id` |
| Correction | Deux mots équivalent si leurs cinq premières lettres coïncident (« prévention » / « prévenir ») |
| Citations | `source_id` de la fiche, vérifié en base (`sources.validation_status = 'approved'`) avant enregistrement dans `message_sources` |
| Hors corpus | Message de repli, jamais de contenu inventé |
| Traçabilité | `messages.model = 'corpus-local'`, `prompt_version = 'corpus-1.0.0'`, drapeaux du garde-fou dans `messages.safety_flags` |

Le chemin local applique les **mêmes motifs bloquants** que le service IA
(`services/ai/app/services/safety.py`), repris dans `apps/api/src/lib/safety-guard.ts` :
posologie chiffrée (`20 mg`, « toutes les 6 heures », « 3 fois par jour »), diagnostic affirmé
(« vous avez… »), fausse rassurance (« ce n'est rien »), fuite de prompt. Une section fautive est
retirée et le drapeau correspondant (`posology`, etc.) est enregistré ; si plus aucune section ne
subsiste, la réponse entière est refusée (`output_blocked`) et le chat bascule sur son message de
repli.

**Conséquence assumée** : la fiche 9 (Diarrhée : zinc) contient la recommandation OMS
« 20 mg par jour pendant 10 à 14 jours ». Le mode simulé ne l'affiche donc jamais : la section est
filtrée. C'est le prix du zéro-posologie ; en mode réel, le même contenu aurait également été
bloqué par le garde-fou du service IA.

Vérifications :

```bash
cd apps/api
npx tsc --noEmit
npm test -w @mediassist/api -- tests/local-knowledge.test.ts
```

Les tests couvrent la sélection de fiche, le repli hors corpus et le garde-fou : une section
contenant « 20 mg » est retirée, une réponse entièrement posologique est refusée, et aucune réponse
tirée du corpus ne contient de posologie.
