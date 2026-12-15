# Politique de sécurité

MediAssist est un projet de démonstration d'information santé. Il n'est pas un dispositif
médical et ne doit pas contenir de données de santé réelles.

## Versions suivies

| Version | Correctifs de sécurité |
| ------- | ---------------------- |
| `main`  | oui                    |
| autres  | non                    |

## Signaler une vulnérabilité

N'ouvrez pas d'issue publique pour une faille de sécurité.

1. Ouvrez l'onglet **Security** du dépôt GitHub, puis **Report a vulnerability**.
2. Décrivez le problème : composant concerné, étapes de reproduction, impact estimé.
3. N'incluez aucune donnée personnelle ou de santé réelle.

Le signalement privé GitHub est activé. Une réponse sera apportée dans les meilleurs délais,
sans engagement de délai contractuel (projet personnel à but de démonstration).

## Périmètre

Sont considérés comme relevant de la sécurité :

- contournement de l'authentification, des rôles ou des blocages du mode démonstration ;
- accès croisé entre comptes ou entre sessions de démonstration ;
- fuite de secrets, de jetons ou de données stockées ;
- injection SQL, XSS, SSRF, traversée de chemin, désérialisation dangereuse ;
- contournement des quotas ou des limites de débit ;
- faille dans les dépendances ou l'image de déploiement.

Sont hors périmètre : la qualité médicale des réponses, l'indisponibilité de l'hébergement
gratuit, les comptes de démonstration volontairement publics et les données fictives.

## Garde-fous en place

- Mots de passe hachés, jetons d'accès courts, jetons de rafraîchissement rotatifs.
- Cookies `HttpOnly`, protection CSRF, en-têtes Helmet et politique CSP.
- Validation d'entrée par schémas Zod sur les routes API.
- Requêtes SQL paramétrées et vérification d'appartenance sur chaque ressource.
- Service IA non exposé publiquement, appelé avec un jeton interne.
- Mode démo : sessions isolées, expiration automatique, blocages serveur, limitation de débit.
- Aucun contenu médical ni secret dans les journaux.
- Dépendances auditées par la CI et mises à jour de sécurité Dependabot activées.

Voir aussi `docs/17-securite.md` et `docs/06-ia-securite.md`.
