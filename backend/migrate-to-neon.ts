
import 'dotenv/config';
import { neon } from '@neondatabase/serverless';
import db from './src/config/database.js';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL belum diatur');
}

const sql = neon(databaseUrl);

function getRows(table: string) {
  const result = db.exec(`SELECT * FROM ${table}`);

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((values) => {
    const record: Record<string, unknown> = {};

    result[0].columns.forEach((column, index) => {
      record[column] = values[index];
    });

    return record;
  });
}

async function migrate() {
  console.log('\n=== MIGRASI SQLITE KE NEON ===\n');

  // 1. TENANTS
  const tenants = getRows('tenants');

  for (const row of tenants) {
    await sql`
      INSERT INTO tenants (
        tenant_id,
        mosque_name,
        mosque_address,
        logo_url,
        background_url,
        status,
        created_at,
        updated_at
      )
      VALUES (
        ${row.tenant_id},
        ${row.mosque_name},
        ${row.mosque_address},
        ${row.logo_url},
        ${row.background_url},
        ${row.status},
        ${row.created_at},
        ${row.updated_at}
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        mosque_name = EXCLUDED.mosque_name,
        mosque_address = EXCLUDED.mosque_address,
        logo_url = EXCLUDED.logo_url,
        background_url = EXCLUDED.background_url,
        status = EXCLUDED.status,
        updated_at = EXCLUDED.updated_at
    `;
  }

  console.log(`Tenants: ${tenants.length} berhasil`);

  // 2. DISPLAY SETTINGS
  const displays = getRows('display_settings');

  for (const row of displays) {
    await sql`
      INSERT INTO display_settings (
        tenant_id,
        logo_url,
        background_url,
        running_texts_json,
        theme_json,
        settings_json,
        audio_json,
        updated_at
      )
      VALUES (
        ${row.tenant_id},
        ${row.logo_url},
        ${row.background_url},
        ${row.running_texts_json},
        ${row.theme_json},
        ${row.settings_json},
        ${row.audio_json},
        ${row.updated_at}
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        logo_url = EXCLUDED.logo_url,
        background_url = EXCLUDED.background_url,
        running_texts_json = EXCLUDED.running_texts_json,
        theme_json = EXCLUDED.theme_json,
        settings_json = EXCLUDED.settings_json,
        audio_json = EXCLUDED.audio_json,
        updated_at = EXCLUDED.updated_at
    `;
  }

  console.log(`Display settings: ${displays.length} berhasil`);

  // 3. PRAYER SETTINGS
  const prayers = getRows('prayer_settings');

  for (const row of prayers) {
    await sql`
      INSERT INTO prayer_settings (
        tenant_id,
        latitude,
        longitude,
        timezone,
        fajr_angle,
        isha_angle,
        madhab,
        iqamah_json,
        correction_json,
        updated_at
      )
      VALUES (
        ${row.tenant_id},
        ${row.latitude},
        ${row.longitude},
        ${row.timezone},
        ${row.fajr_angle},
        ${row.isha_angle},
        ${row.madhab},
        ${row.iqamah_json},
        ${row.correction_json},
        ${row.updated_at}
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        timezone = EXCLUDED.timezone,
        fajr_angle = EXCLUDED.fajr_angle,
        isha_angle = EXCLUDED.isha_angle,
        madhab = EXCLUDED.madhab,
        iqamah_json = EXCLUDED.iqamah_json,
        correction_json = EXCLUDED.correction_json,
        updated_at = EXCLUDED.updated_at
    `;
  }

  console.log(`Prayer settings: ${prayers.length} berhasil`);

  // 4. PRAYER SCHEDULE CACHE
  const schedules = getRows('prayer_schedule_cache');

  for (const row of schedules) {
    await sql`
      INSERT INTO prayer_schedule_cache (
        tenant_id,
        prayer_date,
        schedule_json,
        fetched_at
      )
      VALUES (
        ${row.tenant_id},
        ${row.prayer_date},
        ${row.schedule_json},
        ${row.fetched_at}
      )
      ON CONFLICT (tenant_id, prayer_date) DO UPDATE SET
        schedule_json = EXCLUDED.schedule_json,
        fetched_at = EXCLUDED.fetched_at
    `;
  }

  console.log(`Prayer schedule cache: ${schedules.length} berhasil`);

  console.log('\n=== MIGRASI SELESAI ===');
}

migrate().catch((error) => {
  console.error('\nMIGRASI GAGAL:', error);
  process.exitCode = 1;
});
