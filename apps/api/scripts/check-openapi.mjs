/**
 * Vérifie que la spécification OpenAPI ne dérive pas du code.
 *
 * - échec si une route Express n'est pas documentée ;
 * - avertissement (sans échec) si la spécification décrit une route absente.
 *
 * Aucune dépendance : le fichier YAML est lu par motifs, ce qui suffit pour la
 * forme très régulière de `api/openapi.yaml`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const apiRoot = join(here, "..");
const specPath = join(apiRoot, "..", "..", "api", "openapi.yaml");
const METHODS = "get|post|put|patch|delete";

const appSource = readFileSync(join(apiRoot, "src", "app.ts"), "utf8");
const mounts = new Map();
for (const match of appSource.matchAll(/app\.use\(\s*"(\/api\/v1[^"]*)",\s*(\w+Router)\)/g)) {
  mounts.set(match[2], match[1]);
}

const implemented = new Set();
for (const file of readdirSync(join(apiRoot, "src", "routes"))) {
  if (!file.endsWith(".ts")) continue;
  const source = readFileSync(join(apiRoot, "src", "routes", file), "utf8");
  const routerName = source.match(/export const (\w+Router)/)?.[1];
  if (!routerName) continue;
  const prefix = mounts.get(routerName);
  if (!prefix) continue;

  const pattern = new RegExp(`${routerName}\\.(${METHODS})\\(\\s*"([^"]*)"`, "g");
  for (const match of source.matchAll(pattern)) {
    const suffix = match[2] === "/" ? "" : match[2];
    const path = `${prefix}${suffix}`.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
    implemented.add(`${match[1].toUpperCase()} ${path}`);
  }
}

const spec = readFileSync(specPath, "utf8");
const documented = new Set();
let currentPath = null;
for (const line of spec.split(/\r?\n/)) {
  const pathMatch = line.match(/^ {2}(\/[^:\s]+):\s*$/);
  if (pathMatch) {
    currentPath = pathMatch[1];
    continue;
  }
  const methodMatch = line.match(new RegExp(`^ {4}(${METHODS}):\\s*$`));
  if (methodMatch && currentPath) {
    documented.add(`${methodMatch[1].toUpperCase()} /api/v1${currentPath}`);
  }
}

const missing = [...implemented].filter((route) => !documented.has(route)).sort();
const stale = [...documented].filter((route) => !implemented.has(route)).sort();

console.log(`Routes implémentées : ${implemented.size}`);
console.log(`Opérations documentées : ${documented.size}`);

if (stale.length > 0) {
  console.warn("\nDocumentées mais non implémentées (avertissement) :");
  for (const route of stale) console.warn(`  - ${route}`);
}

if (missing.length > 0) {
  console.error("\nImplémentées mais absentes de api/openapi.yaml :");
  for (const route of missing) console.error(`  - ${route}`);
  process.exit(1);
}

console.log("\nOpenAPI à jour.");
