# 13 — Proposition de valeur

## 1. Canevas de la proposition de valeur

### Tâches de l'utilisateur (jobs)

- Comprendre ce que signifie un symptôme.
- Savoir si une situation justifie une consultation.
- Comprendre une maladie ou un traitement prescrit.
- Comprendre un terme médical entendu en consultation.
- Trouver des mesures de prévention applicables au quotidien.
- Rassurer ou alerter un proche sans se substituer à un soignant.

### Peurs et frustrations (pains)

- Réponses contradictoires trouvées sur Internet.
- Peur de passer pour quelqu'un qui « dérange ».
- Jargon médical incompréhensible.
- Incertitude sur la gravité réelle.
- Crainte que ses questions de santé soient lues ou revendues.
- Attente et coût d'une consultation pour une question simple.

### Bénéfices attendus (gains)

- Une réponse claire, immédiate, en français simple.
- Savoir quoi faire ensuite, concrètement.
- Ne pas se sentir jugé.
- Pouvoir revenir sur ses échanges.
- Avoir confiance dans ce qui est affiché.

## 2. Réponse de MediAssist

| Frein | Réponse |
|---|---|
| Information contradictoire | Corpus sélectionné + sources affichées |
| Jargon | Vulgarisation systématique |
| Incertitude sur la gravité | Détection de signaux + orientation explicite |
| Peur du jugement | Aucune donnée identifiante demandée |
| Peur pour ses données | 3 comptes, accès admin interdit au contenu, suppression possible |
| Doute sur l'IA | Limites affichées, incertitude assumée, aucune promesse |

| Bénéfice | Mécanisme |
|---|---|
| Réponse immédiate | Chat, réponse en moins de 12 s dans 95 % des cas |
| Clarté | Structure : explication, symptômes, prévention, quand consulter |
| Sécurité | Le modèle n'est pas appelé en cas d'urgence |
| Traçabilité | Chaque réponse peut citer ses sources |
| Maîtrise | Historique, suppression, export |

## 3. Énoncé de positionnement

> **Pour** les personnes qui s'interrogent sur leur santé et ne savent pas toujours si elles doivent
> consulter, **MediAssist** est un assistant mobile d'information médicale **qui** explique en
> langage simple, cite ses sources et oriente vers un professionnel.
> **Contrairement** aux moteurs de recherche et aux forums, il encadre ses réponses, refuse de
> diagnostiquer ou de prescrire, et alerte immédiatement en cas de signe grave.

## 4. Trois piliers

### Pilier 1 — Compréhensible
Une réponse structurée, courte, sans jargon, avec les termes médicaux expliqués.

### Pilier 2 — Prudent
Pas de diagnostic, pas de posologie, pas de promesse. L'incertitude est dite. L'urgence est détectée
par des règles indépendantes du modèle.

### Pilier 3 — Vérifiable
Des sources institutionnelles sélectionnées, datées et relues. Aucune référence inventée.

## 5. Preuves et limites

| Promesse | Preuve | Limite assumée |
|---|---|---|
| Réponses compréhensibles | Jeu d'or noté par un relecteur | 3 utilisateurs seulement au pilote |
| Pas de prescription | Contrôle de sortie + tests | Le modèle peut se tromper, d'où le blocage |
| Urgences détectées | 10 scénarios sur 10 | Ne couvre pas toutes les urgences |
| Sources fiables | Table `sources` + statut `approved` | Corpus limité à 20–40 documents |
| Données protégées | 3 comptes, chiffrement, minimisation | Pas d'audit de sécurité externe en V1 |

## 6. Comparaison

| Option | Rapidité | Fiabilité | Personnalisation | Urgence | Confidentialité |
|---|---|---|---|---|---|
| Moteur de recherche | Rapide | Faible | Nulle | Non | Variable |
| Forum / réseaux sociaux | Rapide | Très faible | Nulle | Non | Faible |
| Assistant généraliste non encadré | Rapide | Variable | Moyenne | Non | Selon fournisseur |
| Application médicale grand public | Moyenne | Variable | Moyenne | Parfois | Selon éditeur |
| Consultation médicale | Lente | Élevée | Forte | Oui | Protégée |
| **MediAssist** | Rapide | Encadrée | Moyenne | Oui (règles) | Maîtrisée |

MediAssist ne remplace aucune des lignes du tableau : il se situe entre l'information générale et
l'orientation vers le soignant.

## 7. Messages clés

1. « Comprenez mieux, sans diagnostic. »
2. « Quand c'est grave, MediAssist vous le dit et vous oriente. »
3. « Chaque réponse cite ses sources, quand elles existent. »

**Ton.** Calme, direct, jamais alarmiste, jamais rassurant à tort.

## 8. Ce que la proposition de valeur n'inclut pas

- Aucune promesse de guérison, de diagnostic ou de remplacement du médecin.
- Aucune promesse de disponibilité permanente (API gratuite, meilleur effort).
- Aucune promesse d'exhaustivité des urgences détectées.
- Aucune promesse de confidentialité absolue : seulement des mesures proportionnées et documentées.
