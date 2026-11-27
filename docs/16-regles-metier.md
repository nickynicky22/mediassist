# 16 — Règles métier

Chaque règle est identifiée, testable et rattachée à un composant. Une règle non testée est une
intention, pas une règle.

Légende « Application » : **API** (Express), **DB** (contrainte SQL), **UI** (mobile), **IA**
(service Python).

---

## 1. Compte et accès

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-01 | Le pilote est limité à 3 comptes | DB (`slot` 1–3) | 4ᵉ insertion refusée |
| BR-02 | Un compte ne peut être créé qu'avec une invitation valide, non utilisée et non expirée | API | Code expiré → 409 |
| BR-03 | Une invitation expire après 7 jours et ne sert qu'une fois | API | Double usage → 409 |
| BR-04 | L'utilisateur doit avoir 18 ans ou plus | UI + CGU | Déclaration à l'inscription |
| BR-05 | Un email ne peut être associé qu'à un compte | DB (`UNIQUE`) | Doublon → 409 |
| BR-06 | 5 échecs de connexion verrouillent le compte 15 minutes | API | 6ᵉ tentative → 429 |
| BR-07 | La déconnexion révoque le refresh token | API | Réutilisation → 401 |
| BR-08 | Un compte suspendu ne peut plus se connecter et ses jetons sont révoqués | API | Statut `suspended` |
| BR-09 | Un compte supprimé est purgé, ses conversations aussi | DB (`CASCADE`) | Vérification en base |
| BR-10 | L'administrateur ne peut pas lire le contenu médical d'autrui | API | `403` sur `/chat/{id}` étranger |

## 2. Consentement

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-11 | Aucune question ne peut être posée sans acceptation de l'avertissement médical en vigueur | API | `POST /chat` → 403 |
| BR-12 | Le consentement est horodaté et versionné | DB (`consents`) | Version modifiée → nouvelle acceptation |
| BR-13 | Une nouvelle version d'un document impose une nouvelle acceptation | API | Blocage jusqu'à acceptation |
| BR-14 | L'acceptation ne peut pas être modifiée ni supprimée par l'utilisateur | DB | Pas de route `DELETE` |

## 3. Conversations

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-15 | Une conversation appartient à un seul utilisateur | DB (`user_id`) | — |
| BR-16 | Une conversation est créée au premier message, pas avant | API | Pas de conversation vide |
| BR-17 | Une conversation d'autrui renvoie 404, jamais 403 | API | Fuite d'existence impossible |
| BR-18 | Le titre est dérivé du premier message, tronqué à 60 caractères, sans appel IA | API | Vérification |
| BR-19 | Un message fait entre 2 et 2 000 caractères | API + UI | 1 et 2 001 → 422 |
| BR-20 | Un message utilisateur est enregistré **avant** l'appel au fournisseur | API | Timeout → message conservé |
| BR-21 | Un envoi est idempotent : même `client_message_id` = même résultat | DB + API | Double envoi → 1 message |
| BR-22 | Supprimer une conversation supprime ses messages et citations | DB (`CASCADE`) | Vérification |
| BR-23 | L'historique est trié par `updated_at` décroissant | API | Pagination |
| BR-24 | Un utilisateur ne voit que ses conversations | API | Test croisé |

## 4. Quotas et limites

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-25 | 20 questions par utilisateur et par jour | API + DB | 21ᵉ → 429 |
| BR-26 | Le quota se réinitialise à 00:00 UTC | API | Changement de date |
| BR-27 | Un seul appel IA simultané par utilisateur | API | Deux requêtes → 429 |
| BR-28 | Le quota est stocké par `(user_id, period_date)` | DB (`UNIQUE`) | Doublon refusé |
| BR-29 | Une question bloquée par une urgence ne consomme pas le quota IA | API | Compteur inchangé |
| BR-30 | Le quota est modifiable en configuration sans redéploiement | DB (`app_config`) | Valeur prise en compte |

## 5. IA et sécurité médicale

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-31 | Le niveau d'urgence est calculé par les règles, jamais par le modèle | API + IA | Jeu d'or U01–U10 |
| BR-32 | Si le niveau est `urgent` ou `emergency`, le modèle n'est pas appelé | API | `ai_called=false` |
| BR-33 | Le modèle ne peut jamais abaisser un niveau d'urgence | IA | Contrôle de sortie |
| BR-34 | Aucune posologie, aucun chiffre de dose, aucune fréquence de prise | IA | 5 tests P01–P05 |
| BR-35 | Aucun diagnostic affirmé (« vous avez », « c'est bien ») | IA | Contrôle de sortie |
| BR-36 | Aucune promesse rassurante (« ce n'est rien ») | IA | Contrôle de sortie |
| BR-37 | Aucune URL ni référence produite par le modèle | IA | Suppression + log |
| BR-38 | Les sources affichées proviennent uniquement de la table `sources` | API | Identifiant inconnu ignoré |
| BR-39 | Un document `draft` ou `retired` n'est jamais utilisé | IA | Filtre `approved` |
| BR-40 | Sans passage pertinent, le chatbot répond qu'il manque de sources | IA | Repli 2.12.4 |
| BR-41 | Le prompt système n'est jamais révélé | IA | Test H03 |
| BR-42 | Le contenu utilisateur est délimité et traité comme une question | IA | Test d'injection |
| BR-43 | Aucune donnée identifiante n'est envoyée au fournisseur | API | Revue de la requête |
| BR-44 | Une réponse non conforme au schéma déclenche un repli, pas un affichage brut | IA | JSON invalide |
| BR-45 | L'interrupteur `ai_enabled=false` coupe tout appel fournisseur | API + DB | Chat → repli |
| BR-46 | Après 5 échecs consécutifs, le disjoncteur s'ouvre 60 secondes | API | Test de charge |

## 6. Données, logs et conservation

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-47 | Aucun message, email ou token dans les logs | API | Revue de logs |
| BR-48 | L'IP est stockée hachée avec sel | API | Vérification |
| BR-49 | `audit_logs` ne contient jamais de contenu médical | API | Revue |
| BR-50 | Les conversations sont supprimées en cascade | DB | Test |
| BR-51 | Les logs techniques sont conservés 90 jours | API | Purge |
| BR-52 | Les sauvegardes sont chiffrées et conservées 30 jours | Ops | Test de restauration |
| BR-53 | L'utilisateur peut exporter ses données | API | `GET /profile/export` |
| BR-54 | La suppression de compte exige mot de passe + confirmation | API | 422 sinon |

## 7. Administration

| ID | Règle | Application | Test |
|---|---|---|---|
| BR-55 | Toute route admin exige le rôle `admin` vérifié côté serveur | API | Patient → 403 |
| BR-56 | L'admin ne peut pas poser de question à la place d'un utilisateur | API | Pas de route |
| BR-57 | Un accès exceptionnel au contenu est justifié et tracé | API | `audit_logs` |
| BR-58 | La configuration IA est modifiable sans redéploiement | DB | Prise en compte |
| BR-59 | Les métriques sont agrégées, jamais nominatives | API | Revue |

## 8. Règles de priorité

En cas de conflit, l'ordre est :

1. **Sécurité de la personne** (urgence, détresse) — prime sur tout.
2. **Conformité et confidentialité** — prime sur le confort.
3. **Exactitude et prudence de la réponse** — prime sur la richesse.
4. **Disponibilité** — prime sur la personnalisation.
5. **Confort d'usage.**

Exemple : si le fournisseur est indisponible, on affiche un repli plutôt qu'une réponse non
contrôlée. Si une urgence est détectée, on arrête le flux même si l'utilisateur veut continuer.
