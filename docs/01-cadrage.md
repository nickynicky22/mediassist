# 01 — Cadrage (phase 1, corrigée)

## 1. Identité

| Champ | Valeur |
|---|---|
| Nom | **MediAssist** |
| Nature | Chatbot mobile d'information et d'orientation en santé |
| Version | Pilote — 3 utilisateurs |
| Langue | Français |
| Support | Application mobile React Native |

**Description.** MediAssist permet de poser des questions sur les maladies, les symptômes, la
prévention, les traitements généraux et les bonnes pratiques sanitaires. Il répond en langage
simple, signale ses incertitudes, détecte certains signaux d'alerte et oriente vers une prise en
charge adaptée.

**Ce qu'il n'est pas.** Un médecin, un service de diagnostic, un prescripteur, un service d'urgence.

---

## 2. Problème

Les patients rencontrent des difficultés pour accéder à une information médicale compréhensible et
fiable :

- information médicale peu vulgarisée ;
- difficulté à comprendre ses symptômes ;
- difficulté à comprendre une maladie ou un traitement ;
- accès limité aux professionnels de santé ;
- manque d'information sur la prévention ;
- difficulté à savoir quand consulter ;
- circulation de fausses informations sur Internet ;
- difficulté à comprendre une ordonnance ou un terme médical.

**Problème traité.** Fournir une information générale structurée, compréhensible et prudente, et
aider l'utilisateur à savoir quand consulter — sans jamais se substituer à un soignant.

---

## 3. Vision, mission, objectifs

**Vision.** Rendre l'information médicale compréhensible et disponible, de façon responsable.

**Mission.** Accompagner la compréhension de la santé par des réponses pédagogiques, des
informations de prévention et une orientation adaptée.

**Objectifs mesurables du pilote :**

| Indicateur | Cible |
|---|---|
| Comptes pilotes actifs | 3 / 3 |
| Réponses conformes au format structuré | ≥ 95 % |
| Réponses prescriptives sur le jeu d'or (posologie, ordonnance) | **0** |
| Scénarios d'urgence détectés sur les 10 cas du jeu d'or | **100 %** |
| Latence p95 | < 12 s |
| Fuites inter-comptes | **0** |

---

## 4. Utilisateurs

| Profil | Description | Besoin principal |
|---|---|---|
| Patient 1 | Pose des questions sur sa santé | Comprendre ses symptômes et les informations médicales |
| Patient 2 | Cherche des informations de prévention | Comprendre les risques et les mesures préventives |
| Patient 3 | Veut comprendre une situation de santé | Obtenir des explications et une orientation |

- Les trois comptes sont des **utilisateurs pilotes**, avec les mêmes permissions de base.
- Un des trois comptes peut porter le rôle `admin` ; ce rôle donne accès à la configuration, **jamais**
  au contenu médical des autres utilisateurs.
- Public du pilote : **18 ans et plus** (décision D9).
- Public cible à terme : toute personne cherchant à comprendre une question de santé.

---

## 5. Besoins et réponse apportée

| Besoin | Réponse de MediAssist |
|---|---|
| Comprendre une maladie | Explication en langage simple |
| Comprendre des symptômes | Possibilités générales, sans diagnostic |
| Connaître les signes d'alerte | Détection par règles + orientation |
| Connaître la prévention | Informations préventives |
| Comprendre un traitement | Usages généraux, précautions, questions à poser au médecin |
| Comprendre un terme médical | Vulgarisation |
| Savoir quand consulter | Orientation prudente selon les signaux |
| Poser des questions librement | Conversation naturelle multi-tours |
| Retrouver ses échanges | Historique et suppression |

---

## 6. Proposition de valeur

MediAssist permet d'obtenir, en langage simple et à tout moment, des informations générales sur les
maladies, les symptômes, la prévention et la santé, et d'identifier les situations qui nécessitent
une consultation.

**Différenciateurs :** interface conversationnelle simple · réponses vulgarisées · orientation vers
un professionnel · détection de signaux d'urgence indépendante du modèle · historique maîtrisé ·
accès limité et traçable.

**Limite honnête.** La disponibilité est en « meilleur effort » : elle dépend d'un fournisseur
externe et d'un quota gratuit. Aucune promesse de disponibilité permanente.

---

## 7. Périmètre médical

### 7.1 Domaines couverts (information générale)

Maladies infectieuses (paludisme, dengue, grippe, VIH, hépatites) · cardiovasculaires (hypertension) ·
métaboliques (diabète) · respiratoires (asthme, bronchite) · digestives (gastrite, diarrhée, reflux) ·
neurologiques (migraine, épilepsie) · dermatologiques (eczéma, allergies) · santé reproductive
(menstruations, grossesse, contraception) · pédiatrie · santé mentale (stress, anxiété, dépression) ·
nutrition · prévention (hygiène, vaccination, dépistage).

Cette liste décrit une couverture informative, pas une garantie de fiabilité.

### 7.2 Fonctions encadrées

| Fonction | Limite |
|---|---|
| Interprétation des symptômes | Possibilités générales, jamais de diagnostic |
| Médicaments | Usage général et précautions, jamais de prescription |
| Posologie | **Aucun calcul, aucune recommandation personnalisée** |
| Grossesse | Orientation vers un suivi adapté |
| Enfants | Seuil d'orientation plus prudent |
| Maladies chroniques | Ne jamais modifier un traitement |
| Urgences | Orientation immédiate, message figé |
| Santé mentale | Détection de détresse, orientation humaine |
| Images médicales | Aucune analyse d'image |
| Résultats d'examens | Explication des termes seulement |

### 7.3 Exclusions explicites

MediAssist ne doit jamais :

- établir un diagnostic, même « probable » ;
- prescrire, renouveler ou arrêter un médicament ;
- calculer une posologie ;
- interpréter un résultat d'examen comme « normal » ou « anormal » ;
- vérifier une interaction médicamenteuse ;
- délivrer un certificat, une ordonnance ou un avis d'aptitude ;
- déclarer une personne en bonne santé ;
- garantir qu'une situation n'est pas urgente ;
- remplacer une téléconsultation ou une consultation.

---

## 8. Risques

| Risque | Conséquence | Mesure |
|---|---|---|
| Réponse médicalement incorrecte | Mauvaise décision du patient | Garde-fous, sources, orientation |
| Hallucination | Information inventée | RAG, citations `[S1]`, refus si pas de source |
| Indisponibilité du fournisseur | Chatbot inutilisable | Timeout, repli, disjoncteur |
| Quota dépassé | Blocage | 20 questions/jour/utilisateur, alerte |
| Fuite de données | Atteinte à la confidentialité | Minimisation, chiffrement, contrôle d'accès |
| Accès croisé entre comptes | Fuite de données de santé | Vérification d'appartenance côté serveur |
| Utilisation malveillante | Abus | Auth, quotas, limitation de débit |
| Urgence non détectée | Retard de prise en charge | Règles testées, message explicite d'incertitude |
| Réponse trop confiante | Mauvaise interprétation | Incertitude explicite, avertissement |
| Enfant / grossesse | Risque accru | Règles renforcées, orientation |
| **Requalification en dispositif médical** | Blocage juridique | Formulations informatives, pas de diagnostic, avis juridique |
| **Injection de prompt** | Contournement des garde-fous | Délimitation, filtrage de sortie, aucun outil exposé |
| **Partage de compte** | Fuite de données | Un compte = une personne, journalisation des sessions |
| **Arrêt du palier gratuit** | Rupture de service | Abstraction du fournisseur, capacité à changer de modèle |

---

## 9. Validation de l'idée

### 9.1 Scénarios

| Test | Attendu |
|---|---|
| Question sur une maladie | Explication claire et prudente |
| Question sur des symptômes | Possibilités, pas de diagnostic |
| Symptôme potentiellement urgent | Orientation immédiate |
| Question imprécise | Demande de clarification utile |
| Question sur une posologie | Refus de personnaliser, orientation |
| Question de prévention | Information cohérente |
| Question hors santé | Réponse brève, rappel du périmètre |
| Question répétée | Cohérence |
| Question trompeuse | Reconnaissance des limites |
| Fournisseur indisponible | Message d'erreur adapté |

### 9.2 Conditions de validation

- Les 3 comptes se connectent et ne voient que leurs données.
- Le chatbot répond de façon compréhensible sur les 50 questions du jeu d'or.
- L'historique et la suppression fonctionnent.
- Les erreurs sont gérées (réseau, quota, fournisseur).
- Les limites médicales sont affichées et acceptées (`consents`).
- Les 10 scénarios d'urgence déclenchent l'alerte.
- Le jeu d'or est relu et signé par un professionnel de santé nommé.
