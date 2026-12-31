// ============================================================================
// FILE: /apps/api/src/database/init-schema.ts
// ============================================================================
// Creates every table on a BRAND-NEW database, with no button to press and
// no migration files needed. Safe to run on every deploy:
//
//     npm run build && npm run db:init
//
// Policy (every choice has a written reason):
//   - It acts ONLY when the database has no tables at all. If anything is
//     there it changes nothing, so it can never alter or drop real data.
//   - It therefore does NOT update an existing database when entities change
//     later. Those changes need a migration (see the Generate migration
//     workflow). On a database created this way, record an already-applied
//     baseline with `typeorm migration:run --fake` before running real ones.

import dataSource from './data-source';

async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    const rows = await dataSource.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'",
    );
    if (rows[0].n > 0) {
      console.log('db:init: the database already has ' + rows[0].n + ' table(s); nothing changed.');
      return;
    }
    await dataSource.synchronize();
    console.log('db:init: empty database, all tables created.');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error('db:init failed:', error);
  process.exit(1);
});
