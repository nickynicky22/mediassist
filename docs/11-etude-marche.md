# 11 — Étude de marché

**Périmètre :** Côte d'Ivoire, extension possible Afrique francophone.
**Nature :** étude documentaire (sources publiques 2023–2026), complétée par des hypothèses de
travail explicites. Aucune enquête terrain n'a encore été réalisée.
**Date :** 21 novembre 2026.

---

## 1. Résumé exécutif

- Le marché est **mobile-first** : environ **13,4 millions d'internautes** (40,7 % de la population)
  et **11,53 millions de personnes** utilisant un smartphone fin 2025. Les 185 % d'abonnements
  mobiles ne doivent pas être lus comme un taux d'équipement individuel.
- Le besoin d'orientation est **structurel** : **0,166 médecin pour 1 000 habitants** (environ
  1 médecin pour 6 000 personnes) et **32 % des dépenses de santé** payées directement par les
  ménages.
- Le paysage concurrentiel est **déjà actif** : Kiko (WhatsApp, ivoirien), Santé CIV Djama
  (plateforme nationale), mHealth.ci (agents de santé communautaire), et des acteurs internationaux
  (Ada, Mediktor).
- La **capacité à payer individuellement est faible**. Un modèle gratuit pour l'utilisateur, financé
  par des partenariats (assureurs, cliniques, pharmacies, ONG), est plus crédible qu'un abonnement.
- La **conformité est un prérequis**, pas une option : les données de santé sont sensibles au sens
  de la loi n° 2013-450, et l'hébergement ou le modèle hors CEDEAO implique un encadrement des
  transferts.

**Conclusion.** Le besoin est réel, la concurrence existe, la technologie est accessible. La
différenciation de MediAssist ne peut pas être « un chatbot » : elle doit être la **confiance**
(sources, limites explicites, urgence détectée sans le modèle) et l'**ancrage local**.

---

## 2. Méthodologie et limites

| Élément | Statut |
|---|---|
| Sources | ARTCI, Banque mondiale/OMS, DataReportal, OMS, loi ivoirienne, sites éditeurs |
| Période | 2023–2026 |
| Enquête terrain | **Aucune** |
| Entretiens utilisateurs | **Aucun** (protocole dans `docs/12-analyse-utilisateurs.md`) |
| Taille de marché | Ordre de grandeur, pas une mesure |

Les chiffres d'acteurs privés (Kiko, Ada, Mediktor) sont **déclaratifs** et non audités
indépendamment. Ils servent à situer, pas à prouver.

---

## 3. Marché et connectivité

| Indicateur | Valeur | Année | Lecture |
|---|---|---|---|
| Abonnements mobiles | 60,7 millions (185,4 %) | 2025 | Abonnements, pas personnes |
| Abonnements Internet mobile | 38,5 millions (117,5 %) | 2025 | Idem |
| Internautes | 13,4 millions (40,7 %) | 2025 | Estimation modélisée |
| Personnes utilisant un smartphone | 11,53 millions (42,4 %) | 2024 | Enquête déclarative |
| Ménages connectés | 75,1 % (87,6 % urbain, 60,4 % rural) | 2024 | Fracture urbain/rural |
| Population hors ligne | 59,3 % | 2025 | La majorité reste à couvrir |

**Implications produit :**

- Android d'entrée de gamme, écrans modestes, forfaits data limités.
- Connexion instable : mode hors-ligne et réessai obligatoires.
- Français simple ; les langues locales sont une opportunité de phase ultérieure.
- Un canal WhatsApp serait plus inclusif qu'une application native, mais moins maîtrisable pour les
  garde-fous. À envisager en phase 4, pas en V1.

Sources : ARTCI, *Statistiques du marché des télécommunications 2025* (avril 2026) ; ARTCI,
*Mesure de la société de l'information 2024* (2026) ; DataReportal, *Digital 2026: Côte d'Ivoire*.

---

## 4. Contexte sanitaire

| Indicateur | Valeur | Année | Source |
|---|---|---|---|
| Médecins / 1 000 hab. | 0,166 | 2023 | Banque mondiale / OMS |
| Infirmiers et sages-femmes / 1 000 | 0,793 | 2023 | Banque mondiale / OMS |
| Densité soignante combinée | 0,959 / 1 000 | 2023 | Calcul |
| Paiements directs des ménages | 32,0 % des dépenses de santé | 2023 | GHED |
| Dépense directe par habitant | 28,05 USD | 2023 | GHED |
| Santé / PIB | 3,43 % | 2023 | GHED |

**Lecture.** Environ **1 soignant pour 1 040 personnes**. Le recours au soignant est donc rare et
coûteux ; une partie des questions reste sans réponse. C'est précisément le créneau d'un outil
d'**information et d'orientation** : il ne remplace pas le soignant, il aide à décider quand y aller.

**Mais** la faible capacité à payer signifie qu'un abonnement individuel est peu probable. Le modèle
économique doit reposer sur un tiers payant.

---

## 5. Cadre réglementaire

| Sujet | Ce que dit le cadre | Conséquence pour MediAssist |
|---|---|---|
| Données de santé | Données sensibles (loi n° 2013-450) | Consentement explicite, sécurité renforcée |
| Traitement de données médicales | Autorisation préalable de l'Autorité de protection | Formalité à engager avant le pilote réel |
| Transfert hors CEDEAO | Autorisé sous conditions de protection équivalente | Fournisseur IA et hébergeur à choisir en conséquence |
| Autorité | ARTCI | Déclaration, autorisation, contrôle |
| IA en santé | OMS 2024 : plus de 40 recommandations, 6 principes éthiques | Transparence, responsabilité, audits |
| Chatbot donnant un avis médical | « Probablement un dispositif médical » selon l'OMS | Rester dans l'information et l'orientation, pas le conseil personnalisé |

⚠️ **Ces points doivent être confirmés par un conseil juridique ivoirien** avant toute mise en
production avec des utilisateurs réels. Le positionnement « information et orientation » réduit le
risque mais ne supprime pas les obligations liées aux données de santé.

---

## 6. Paysage concurrentiel

| Acteur | Modèle | Force | Faiblesse / leçon |
|---|---|---|---|
| **Kiko / La Ruche Health** | Chatbot WhatsApp ivoirien, français, texte et voix | Canal local validé ; +150 000 interactions (mai 2024, déclaratif) | Conversion vers le soin faible : 189 rendez-vous ; preuve clinique non publique |
| **Santé CIV Djama** | Plateforme nationale de télémédecine avec assistant IA 24/7 | Adossée à l'État et à l'Identité Santé Nationale | Usage réel non documenté publiquement |
| **mHealth.ci** | Outil pour agents de santé communautaire | Déploiement national, 20 000 ménages enquêtés, 100 % d'acceptabilité déclarée | Ce n'est pas un chatbot patient |
| **Ada Health** | Application grand public, 7 langues dont le français | 35 M d'évaluations, validation clinique, dispositif CE classe IIa | Aucune implantation ivoirienne identifiée |
| **Mediktor** | B2B + grand public, 18 langues | Architecture hybride LLM + moteur clinique validé | Modèle B2B, pas de présence locale |
| **Babylon / eMed** | Ancien géant B2C | — | Faillite en 2023 : le B2C à grande échelle peut être destructeur |
| **K Health** | B2C arrêté fin 2025, repli B2B | 9 M d'utilisateurs revendiqués | Le chatbot seul ne suffit pas ; la distribution compte plus que la technologie |

**Enseignement central.** Les acteurs qui durent ne vendent pas « un chatbot » : ils vendent une
**distribution** (WhatsApp, assurance, système de santé) et une **preuve** (validation clinique,
intégration au parcours de soin). MediAssist doit préparer l'un et l'autre dès le pilote.

---

## 7. Analyse concurrentielle (5 forces)

| Force | Intensité | Pourquoi |
|---|---|---|
| Nouveaux entrants | **Élevée** | Une API de LLM suffit pour lancer un prototype |
| Pouvoir des fournisseurs IA | **Élevée** | Quotas, changements de conditions, coûts |
| Pouvoir des utilisateurs | **Élevée** | Alternatives gratuites, faible consentement à payer |
| Produits substituts | **Élevée** | Recherche web, forums, WhatsApp, médecin |
| Rivalité | **Moyenne à élevée** | Kiko, plateforme nationale, applications internationales |

**Conséquence stratégique.** MediAssist ne peut pas gagner par la technologie. Il peut gagner par la
**confiance vérifiable** : sources affichées, refus explicite de diagnostiquer, urgence détectée par
règles, données maîtrisées, transparence sur les limites.

---

## 8. SWOT

| Forces | Faiblesses |
|---|---|
| Positionnement prudent et clair | Un seul fondateur, compétences à couvrir |
| Architecture qui permet de changer de fournisseur | Quatre services pour trois utilisateurs |
| Sources et limites intégrées au produit | Corpus médical encore à constituer |
| Coût marginal quasi nul au pilote | Pas encore de preuve d'usage |

| Opportunités | Menaces |
|---|---|
| Partenariats assureurs, cliniques, pharmacies, ONG | Arrivée d'un acteur national mieux distribué |
| WhatsApp comme canal inclusif | Durcissement réglementaire sur les données de santé |
| IA en santé soutenue par les institutions | Baisse ou fin des paliers gratuits |
| Besoin structurel de triage et d'orientation | Perte de confiance après une mauvaise réponse |

---

## 9. Dimensionnement (ordre de grandeur)

| Niveau | Base | Valeur | Statut |
|---|---|---|---|
| TAM | Internautes en Côte d'Ivoire | ~13,4 M | Donnée 2025 |
| SAM | Adultes francophones équipés d'un smartphone | ~6 à 7 M | **Hypothèse de calcul** (60 % des 11,53 M) |
| SOM pilote | Utilisateurs accompagnés | 3 | Décision projet |
| SOM an 1 | Utilisateurs via 2 partenariats | 500 à 1 000 | **Objectif hypothétique**, à valider |

⚠️ Le SAM et le SOM ne sont pas des données de marché : ce sont des ordres de grandeur pour
dimensionner l'effort, pas pour lever des fonds.

---

## 10. Recommandations

1. **Rester gratuit pour l'utilisateur.** Tester un modèle B2B2C (clinique, assurance, pharmacie,
   ONG) plutôt qu'un abonnement individuel.
2. **Commencer par une application native**, plus contrôlable pour les garde-fous ; envisager
   WhatsApp en phase 4 comme canal d'acquisition.
3. **Verrouiller la conformité avant le pilote réel** : autorisation ARTCI, hébergement, transferts,
   consentement.
4. **Construire la preuve avant de scaler** : jeu d'or, relecture médicale, taux de conversion vers
   une consultation.
5. **Ne pas se positionner comme un concurrent du médecin ni comme un dispositif médical.**
6. **Prévoir un plan de repli** si le fournisseur IA change de conditions ou ferme son palier gratuit.

---

## 11. Sources

| Source | Date | Usage |
|---|---|---|
| [ARTCI — Statistiques télécoms 2025](https://artci.ci/wp-content/uploads/2026/08/RAPPORT-ARTCI-Annuel-2025.pdf) | avril 2026 | Abonnements, Internet |
| [ARTCI — MSI 2024](https://artci.ci/wp-content/uploads/2026/06/Rsum_Excutif_MSI_2024_200226.pdf) | 2026 | Ménages, smartphones |
| [DataReportal — Digital 2026: Côte d'Ivoire](https://datareportal.com/reports/digital-2026-cote-divoire) | nov. 2025 | Internautes, hors ligne |
| [Banque mondiale — médecins / 1 000](https://api.worldbank.org/v2/country/CIV/indicator/SH.MED.PHYS.ZS?date=2023&format=json) | 2023 | Densité médicale |
| [Banque mondiale — infirmiers / 1 000](https://api.worldbank.org/v2/country/CIV/indicator/SH.MED.NUMW.P3?date=2023&format=json) | 2023 | Densité soignante |
| [GHED — paiements directs](https://api.worldbank.org/v2/country/CIV/indicator/SH.XPD.OOPC.CH.ZS?date=2023&format=json) | 2023 | Dépenses des ménages |
| [OMS — guidance LMM](https://www.who.int/news/item/18-01-2024-who-releases-ai-ethics-and-governance-guidance-for-large-multi-modal-models) | janv. 2024 | Éthique, dispositif médical |
| [Loi n° 2013-450](https://www.artci.ci/images/stories/pdf/lois/loi_2013_450.pdf) | 2013 | Données personnelles |
| [ARTCI — missions](https://artci.ci/missions) | 2026 | Autorité de protection |
| [UNICEF — mHealth](https://www.unicef.org/cotedivoire/communiqu%C3%A9s-de-presse/c%C3%B4te-divoire-le-minist%C3%A8re-de-la-sant%C3%A9-et-lunicef-renforcent-la-digitalisation) | août 2026 | Santé numérique |
| [Kiko — Africa Prize](https://reports.raeng.org.uk/africa-prize-2024-interactive-showcase/rory-assandey.html) | 2024 | Concurrent local |
| [Ada Health](https://about.ada.com/health-plans) | 2024 | Benchmark international |
| [Mediktor](https://www.mediktor.com/en) | 2026 | Benchmark international |
| [K Health — transition](https://khealth.com/app-transition-faq/) | 2025 | Leçon B2C |
