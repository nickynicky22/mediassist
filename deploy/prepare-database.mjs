#!/usr/bin/env node
// Prépare une base distante (TiDB Cloud Starter, MySQL managé…) :
// crée le schéma nommé dans DATABASE_URL s'il n'existe pas, puis vérifie la connexion.
//
//   DATABASE_URL='mysql://user:pass@host:4000/mediassist' DATABASE_SSL=true \
//     node deploy/prepare-database.mjs
//
// À lancer depuis la racine du dépôt (mysql2 est installé par les workspaces npm).

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const mysql = require("mysql2/promise");

const raw = process.env.DATABASE_URL;
if (!raw) {
  console.error("DATABASE_URL manquant. Exemple : mysql://user:pass@host:4000/mediassist");
  process.exit(1);
}

let url;
try {
  url = new URL(raw);
} catch {
  console.error("DATABASE_URL n'est pas une URL valide.");
  process.exit(1);
}

const database = url.pathname.replace(/^\//, "");
if (!database) {
  console.error("DATABASE_URL doit contenir un nom de base (…:4000/mediassist).");
  process.exit(1);
}

const port = url.port ? Number(url.port) : 3306;
const useSsl = process.env.DATABASE_SSL === "true";

const connection = await mysql.createConnection({
  host: url.hostname,
  port,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  charset: "utf8mb4",
  connectTimeout: 15000,
  ...(useSsl ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } } : {}),
});

try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(database)}`);
  const [rows] = await connection.query("SELECT VERSION() AS version, DATABASE() AS current");
  const version = rows[0]?.version ?? "inconnue";
  console.log(
    `✓ Base « ${database} » disponible sur ${url.hostname}:${port} ` +
      `(serveur ${version}, TLS ${useSsl ? "activé" : "désactivé"})`,
  );
} finally {
  await connection.end();
}
