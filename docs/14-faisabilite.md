# 14 — Analyse de faisabilité

## 1. Conclusion

**Le projet est faisable**, à trois conditions :

1. Un fournisseur d'IA acceptant des données de santé sans entraînement est identifié (D1).
2. Le cadre juridique est clarifié avant tout utilisateur réel (autorisation ARTCI, transferts).
3. Le corpus médical est relu par un professionnel de santé nommé.

Sans ces trois conditions, le projet reste un **prototype technique**, pas un pilote.

## 2. Faisabilité technique

| Brique | Difficulté | Compétence requise | Risque |
|---|---|---|---|
| React Native | Moyenne | Navigation, composants, stockage sécurisé | Moyen |
| Express + MySQL | Faible | API REST, SQL, migrations | Faible |
| Auth JWT + refresh | Moyenne | Sécurité des sessions | Moyen |
| Service Python | Moyenne | FastAPI, parsing, appels HTTP | Moyen |
| RAG | Moyenne à élevée | Découpage, recherche, seuils | Élevé |
| Garde-fous | Élevée | Règles, tests, contrôle de sortie | Élevé |
| Déploiement | Moyenne | Réseau privé, secrets, sauvegardes | Moyen |

**Points de vigilance.**

- Le RAG est la brique la plus risquée : un mauvais découpage ou un seuil mal calibré produit soit
  des réponses hors sujet, soit des replis systématiques.
- Les garde-fous ne peuvent pas être délégués au prompt : ils doivent être testés.
- Quatre services pour trois utilisateurs, c'est lourd à maintenir. Le séquencement de
  `docs/09-roadmap.md` (M1 sans IA, M3 avec Python) réduit ce risque.

**Compétences à couvrir :**

| Domaine | Niveau attendu |
|---|---|
| JavaScript / TypeScript | Autonome |
| React Native | Autonome |
| Node.js / Express | Autonome |
| SQL / MySQL | Autonome |
| Python / FastAPI | Autonome |
| Sécurité applicative | Intermédiaire |
| RAG / recherche | Intermédiaire |
| Design mobile | Intermédiaire |

Si une compétence manque, elle doit être apprise **avant** le jalon concerné, pas pendant.

## 3. Faisabilité des données

| Élément | Statut | Risque |
|---|---|---|
| Corpus de 20 à 40 documents | À constituer | Moyen |
| Sources institutionnelles (OMS, CDC, NHS, ministère) | Identifiées | Faible |
| Licences de réutilisation | **À vérifier document par document** | Élevé |
| Relecture médicale | Non engagée | **Élevé** |
| Français | Oui | Faible |
| Mise à jour du corpus | Processus à définir | Moyen |

**Règle.** Un document sans licence vérifiée ou sans relecteur reste en `draft` et n'est jamais
utilisé par le retrieval.

## 4. Faisabilité juridique

| Sujet | Risque | Mesure |
|---|---|---|
| Qualification en dispositif médical | Élevé | Rester informatif, pas de diagnostic, avis juridique |
| Données de santé | Élevé | Consentement, sécurité, minimisation |
| Autorisation ARTCI | Élevé | Formalité avant le pilote réel |
| Transfert hors CEDEAO | Élevé | Choisir un hébergement/fournisseur compatible ou obtenir l'autorisation |
| Conditions du fournisseur IA | Moyen | Vérifier l'interdiction d'usage médical |
| Mineurs | Moyen | Pilote 18+ (D9) |
| Responsabilité | Moyen | CGU, avertissements, journalisation |

⚠️ Cette analyse n'est pas un avis juridique. Un conseil ivoirien doit valider les points
« données de santé » et « transfert » avant la mise en production.

## 5. Faisabilité opérationnelle

| Sujet | Réalité du pilote | Mesure |
|---|---|---|
| Utilisateurs | 3, accompagnés | Accueil individuel, 10 scénarios guidés |
| Support | Un seul fondateur | Canal unique, réponses sous 48 h |
| Incidents | Aucun astreinte 24/7 | Message de repli, correction le jour ouvré |
| Données | Volume faible | Sauvegarde quotidienne, restauration testée |
| Modération | Pas de contenu public | Aucun forum, aucune image |
| Maintenance | 2 h/semaine | Correctifs, corpus, quotas |

## 6. Faisabilité économique

| Poste | Coût annuel estimé | Commentaire |
|---|---|---|
| Domaine | ~8 000 FCFA | `.com` ou `.ci` |
| Hébergement | 0 à 40 000 FCFA | Palier gratuit ou VPS |
| Base MySQL | 0 à 118 000 FCFA | Auto-hébergée ou managée |
| Fournisseur IA | 0 à 65 000 FCFA | Gratuit au pilote, repli payant |
| Emails | 0 | Palier gratuit |
| Stores | ~15 000 à 75 000 FCFA | Play unique, Apple annuel |
| **Total** | **~8 000 à 300 000 FCFA** | Voir `docs/15-couts-delais.md` |

**Revenus du pilote :** aucun. Le projet est financé par le porteur. La viabilité économique
suppose un tiers payant (partenariat), pas un abonnement individuel — voir l'étude de marché.

## 7. Faisabilité temporelle

| Jalon | Durée | Dépendance |
|---|---|---|
| M1 — Socle | 2 semaines | D4, D5 |
| M2 — Mobile | 2 semaines | M1 |
| M3 — Service IA + RAG | 2 semaines | D1, D2, corpus |
| M4 — Fournisseur réel | 1 semaine | M3 |
| M5 — Recette + pilote | 1 semaine | Relecture médicale |
| **Total** | **8 semaines** | À 15 h/semaine |

Avec une activité professionnelle ou des études à plein temps, compter **10 à 12 semaines**.

## 8. Alternatives étudiées

| Alternative | Avantage | Raison de ne pas la retenir en V1 |
|---|---|---|
| Bot WhatsApp | Canal adopté localement, plus inclusif | Garde-fous et UI moins maîtrisables ; phase 4 |
| Application web seule | Plus simple à déployer | Moins adaptée à l'usage mobile quotidien |
| Sans service Python | Moins de services | Perte du RAG et de l'abstraction fournisseur |
| Sans RAG | Plus simple | Hallucinations plus fréquentes, pas de sources |
| Sans base de données | Prototype plus rapide | Pas d'historique, pas de quotas, pas de consentement |

## 9. Conditions de go / no-go

| Condition | Statut | Conséquence si non remplie |
|---|---|---|
| Fournisseur IA choisi, sans entraînement | **Non tranché** | Pas de pilote réel |
| Relecture médicale du jeu d'or | **Non faite** | Pas de validation du comportement |
| Corpus avec licences vérifiées | **Non fait** | Retrieval impossible |
| Cadre juridique validé | **Non fait** | Pas de mise en production |
| Maquettes P0 | **Non faites** | Développement mobile à l'aveugle |
| Budget minimal | ~8 000 à 50 000 FCFA | Blocage matériel |

**Décision recommandée :** GO pour le développement M1–M2 (socle et mobile, sans IA), NO-GO pour le
pilote réel tant que les quatre premières conditions ne sont pas remplies.
