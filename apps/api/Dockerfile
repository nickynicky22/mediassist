# syntax=docker/dockerfile:1
# API MediAssist — image de production.
# Le contexte de build est la RACINE du dépôt (workspaces npm) : voir docker-compose.prod.yml.

ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci

# --- Compilation TypeScript -------------------------------------------------
FROM deps AS build
WORKDIR /app
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN npm run build -w @mediassist/api

# --- Image d'exécution ------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --workspace @mediassist/api --include-workspace-root \
 && npm cache clean --force

COPY --from=build /app/apps/api/dist apps/api/dist
# Corpus des fiches approuvées : réponses du mode simulé (aucun appel IA).
COPY services/ai/app/knowledge/corpus services/ai/app/knowledge/corpus

USER node
EXPOSE 3000
CMD ["node", "apps/api/dist/server.js"]

# --- Cible migrations (outillage de développement, jamais exposée) ----------
# Utilisée par `docker compose run --rm migrate`, puis jetée.
FROM deps AS migrator
WORKDIR /app
COPY tsconfig.base.json ./
COPY apps/api apps/api
COPY db db
CMD ["npx", "tsx", "apps/api/scripts/migrate.ts"]
