import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DataSyncService } from '../services/dataSyncService';

/**
 * Performs a live Dota 2 database sync and writes the resulting snapshot to the
 * runtime cache and the bundled seed file (used when the network is unavailable).
 */
async function main(): Promise<void> {
  const root = process.cwd();
  const dataDir = process.env.DOTA_DATA_DIR ? path.resolve(process.env.DOTA_DATA_DIR) : path.join(root, 'server', 'data');
  const seedPath = path.join(root, 'server', 'src', 'data', 'seed-db.json');
  const service = new DataSyncService({ dataDir, autoStartTimer: false, logger: console, retryDelayMs: 1000 });
  await service.init();
  const result = await service.sync('manual');
  const db = service.getPublicDatabase();

  console.log(
    JSON.stringify(
      {
        success: result.success,
        version: result.meta.version,
        lastError: result.meta.lastError,
        counts: result.meta.counts,
        sources: result.meta.sources.map((s) => ({ id: s.id, ok: s.ok, records: s.records, latencyMs: s.latencyMs })),
      },
      null,
      2,
    ),
  );

  if (!result.success) {
    process.exitCode = 1;
    return;
  }

  // Keep the full database (including service records) in the cache and the
  // public database in the bundled seed to keep the client bundle lean.
  await fs.writeFile(seedPath, JSON.stringify(db), 'utf8');
  console.log(`Seed обновлён: ${seedPath}`);

  const categories: Record<string, number> = {};
  for (const item of db.items) categories[item.category] = (categories[item.category] ?? 0) + 1;
  console.log('Категории:', categories);
  const attrs: Record<string, number> = {};
  for (const hero of db.heroes) attrs[hero.primaryAttr] = (attrs[hero.primaryAttr] ?? 0) + 1;
  console.log('Атрибуты героев:', attrs);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
