# syntax=docker/dockerfile:1
# Frontend MediAssist + reverse proxy TLS.
# Contexte de build : racine du dépôt.

ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @mediassist/web --include-workspace-root
COPY apps/web apps/web
# VITE_API_URL n'est pas défini : le front appelle /api/v1, servi par le proxy Caddy (même origine).
RUN npm run build -w @mediassist/web

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv/web
