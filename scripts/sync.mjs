import { getDb, getExactCounts } from '../server/db.mjs';
import { runFullSync, runSourceSync } from '../server/ingest.mjs';

const args = process.argv.slice(2);
const statusOnly = args.includes('--status');
const sourceArg = args.find((a) => a.startsWith('--source='))?.split('=')[1];

const db = getDb();

if (statusOnly) {
  console.log('=== LokLekha Database Counts ===');
  console.log(JSON.stringify(getExactCounts(db), null, 2));
  const sources = db.prepare(`SELECT source_key, status, last_success_at, total_imported, total_updated, last_error FROM sync_sources`).all();
  console.table(sources);
  process.exit(0);
}

console.log(sourceArg ? `Running sync for: ${sourceArg}` : 'Running FULL LokLekha sync...');
const t0 = Date.now();
if (sourceArg) {
  const res = await runSourceSync(sourceArg, db);
  console.log(JSON.stringify(res, null, 2));
} else {
  const res = await runFullSync(db);
  console.log('=== Sync Results ===');
  console.table(res.results);
  console.log('=== Exact SQLite Database Counts ===');
  console.log(JSON.stringify(res.counts, null, 2));
}
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
