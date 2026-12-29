/**
 * Copies the Dota 2 database snapshot into `public/data/dota-db.json`.
 *
 * The client is a purely static SPA: at runtime it fetches this JSON file
 * relative to the document base URL instead of calling a backend API.
 * `server/src/data/seed-db.json` is the single source of truth; it is refreshed
 * from the live Valve Data Feed and OpenDota by `npm run sync` (run locally or
 * by the GitHub Actions workflow before building).
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceFile = path.join(root, 'server', 'src', 'data', 'seed-db.json');
const outputDir = path.join(root, 'public', 'data');
const outputFile = path.join(outputDir, 'dota-db.json');

function fail(message) {
  console.error(`[prepare-data] ${message}`);
  process.exit(1);
}

async function main() {
  let raw;
  try {
    raw = await fs.readFile(sourceFile, 'utf8');
  } catch {
    fail(`Seed database not found at ${sourceFile}. Run "npm run sync" first.`);
  }

  let db;
  try {
    db = JSON.parse(raw);
  } catch {
    fail('Seed database is not valid JSON.');
  }

  const valid =
    db &&
    typeof db === 'object' &&
    db.meta &&
    typeof db.meta.version === 'string' &&
    Array.isArray(db.items) &&
    db.items.length > 0 &&
    db.items.every((item) => typeof item.available === 'boolean' && typeof item.availabilityStatus === 'string') &&
    Array.isArray(db.heroes) &&
    db.heroes.length > 0;
  if (!valid) {
    fail('Seed database has an unexpected structure.');
  }

  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(outputFile, JSON.stringify(db), 'utf8');

  console.log(
    `[prepare-data] public/data/dota-db.json <- version ${db.meta.version} ` +
      `(${db.items.length} items, ${db.heroes.length} heroes, generated ${db.meta.generatedAt})`,
  );
}

await main();
