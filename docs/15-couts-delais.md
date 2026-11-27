# 15 — Première estimation des coûts et des délais

**Hypothèses :** 1 EUR = 655,957 FCFA (parité fixe). Prix indicatifs 2026, à reverifier avant achat.
Le projet est développé par le porteur : le temps n'est pas une dépense monétaire, mais il est
valorisé pour mesurer le coût réel.

---

## 1. Trois scénarios

| Poste | Minimal | Recommandé | Confortable |
|---|---|---|---|
| Domaine | 8 000 | 8 000 | 8 000 |
| Hébergement API | 0 (palier gratuit) | 40 000 (VPS) | 40 000 |
| MySQL | 0 (local / inclus) | 0 (sur VPS) | 118 000 (managé) |
| Service Python | 0 (inclus) | 0 (inclus) | 0 |
| Fournisseur IA | 0 (gratuit) | 0 (gratuit) | 65 000 (repli payant) |
| Emails | 0 | 0 | 0 |
| Google Play | 0 (diffusion interne) | 15 000 | 15 000 |
| Apple App Store | 0 | 0 | 60 000 |
| Supervision | 0 | 0 | 0 |
| Design | 0 | 0 | 50 000 |
| **Total annuel** | **~8 000 FCFA** | **~63 000 FCFA** | **~356 000 FCFA** |
| **Équivalent EUR** | ~12 € | ~96 € | ~543 € |

**Recommandation :** scénario **recommandé**, avec une réserve de 20 % (≈ 75 000 FCFA) pour absorber
un changement de conditions du fournisseur IA.

> Les paliers gratuits ne sont pas un engagement contractuel. Prévoir dès le départ la capacité de
> passer au payant sans reconstruire l'application (abstraction du fournisseur).

---

## 2. Détail des postes

| Poste | Fourchette | Commentaire |
|---|---|---|
| Domaine `.com` | 8 000 – 15 000 FCFA/an | `.ci` souvent plus cher |
| VPS 1 vCPU / 1 Go | 3 500 – 6 000 FCFA/mois | Suffisant pour 3 utilisateurs |
| MySQL managé | 0 – 12 000 FCFA/mois | Inutile à cette échelle |
| API IA gratuite | 0 | Quota à surveiller |
| API IA payante | 5 000 – 15 000 FCFA/mois | Selon modèle et volume |
| Email transactionnel | 0 | Palier gratuit (100–3 000 emails/mois) |
| Google Play | 25 USD une fois (~15 000 FCFA) | Compte développeur |
| Apple Developer | 99 USD/an (~60 000 FCFA) | Seulement pour iOS |
| Maquettes Figma | 0 | Palier gratuit suffisant |
| Nom de marque / dépôt | 0 – 300 000 FCFA | Uniquement si dépôt |

---

## 3. Coût du temps

| Jalon | Heures | Détail |
|---|---|---|
| M1 — Socle (auth, base, chat simulé) | 28 h | 2 semaines |
| M2 — Mobile | 34 h | 2 semaines |
| M3 — Service Python + RAG | 30 h | 2 semaines |
| M4 — Fournisseur réel | 16 h | 1 semaine |
| M5 — Recette + pilote | 18 h | 1 semaine |
| Documentation et corrections | 14 h | Transverse |
| **Total** | **140 h** | 8 à 10 semaines à 15 h/semaine |

**Valorisation indicative :** 140 h × 5 000 FCFA/h = **700 000 FCFA** de temps investi. Ce n'est pas
une dépense, mais cela permet de comparer avec un prestataire (compter 3 à 5 fois plus).

---

## 4. Délais

| Semaine | Contenu | Livrable de fin de semaine |
|---|---|---|
| 1 | Décisions, dépôt, base, auth | 3 comptes, 4ᵉ refusé |
| 2 | Chat simulé, erreurs, consentement | Parcours API complet sans IA |
| 3 | Navigation, composants, onboarding | Écrans P0 navigables |
| 4 | Chat, urgence, historique, profil | Parcours mobile complet |
| 5 | Service Python, contrat interne | `/internal/v1/answer` |
| 6 | Corpus, retrieval, seuil | Réponses sourcées ou repli |
| 7 | Fournisseur réel, quotas, disjoncteur | Chat réel fonctionnel |
| 8 | Jeu d'or, sécurité, pilote | Rapport de recette |

**Marge :** +2 semaines. Les retards les plus probables sont le corpus (licences, relecture) et le
choix du fournisseur.

---

## 5. Ce qui peut faire dérailler le budget

| Risque | Impact | Parade |
|---|---|---|
| Fin du palier gratuit IA | +5 000 à 15 000 FCFA/mois | Abstraction fournisseur, quota bas |
| Changement de conditions du fournisseur | Blocage | Contrat de sortie, deuxième fournisseur testé |
| Publication iOS | +60 000 FCFA/an | Rester sur Android au pilote |
| Stockage des sauvegardes | +2 000 à 5 000 FCFA/mois | Rétention 30 jours |
| Audit juridique | +100 000 à 400 000 FCFA | Budget séparé, avant production |
| Relecture médicale rémunérée | +50 000 à 200 000 FCFA | Prévoir dès le départ |

**Coût caché le plus probable :** le temps de constitution et de mise à jour du corpus. Compter
**20 à 30 heures** en plus des 140 h si aucun document n'est fourni au départ.

---

## 6. Plan de financement minimal

| Étape | Montant | Usage |
|---|---|---|
| Démarrage | 10 000 FCFA | Domaine |
| Développement | 0 | Paliers gratuits |
| Avant pilote | 15 000 FCFA | Google Play + réserve |
| Après pilote | 60 000 FCFA/an | VPS + IA de repli |
| Avant diffusion large | 300 000 à 700 000 FCFA | Juridique + audit + relecture |

Le pilote à 3 utilisateurs peut donc démarrer avec **moins de 30 000 FCFA** de dépenses cash, à
condition d'accepter les paliers gratuits et de limiter la diffusion à Android.

---

## 7. Résumé

| Question | Réponse |
|---|---|
| Combien coûte le pilote ? | 10 000 à 30 000 FCFA en cash |
| Combien coûte une année d'exploitation ? | 60 000 à 360 000 FCFA selon le confort |
| Combien de temps ? | 8 semaines à 15 h/semaine, 10 à 12 semaines en réalité |
| Quel est le vrai coût ? | Le temps (140 h) et la relecture médicale |
| Quelle marge ? | 2 semaines et 20 % de budget |
