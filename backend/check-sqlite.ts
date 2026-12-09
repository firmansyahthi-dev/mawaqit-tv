
import db from './src/config/database.js';

const tables = [
  'tenants',
  'display_settings',
  'prayer_settings',
  'prayer_schedule_cache',
];

for (const table of tables) {
  console.log(`\n========== ${table} ==========`);

  const result = db.exec(`SELECT * FROM ${table}`);

  if (result.length === 0) {
    console.log('Tidak ada data');
    continue;
  }

  const columns = result[0].columns;

  for (const row of result[0].values) {
    const record: Record<string, unknown> = {};

    columns.forEach((column, index) => {
      record[column] = row[index];
    });

    console.log(JSON.stringify(record, null, 2));
  }
}

console.log('\nPemeriksaan data selesai.');

