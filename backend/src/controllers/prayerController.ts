import type { Request, Response } from 'express';
import sql from '../config/neon.js';
import { getSingleRouteParam } from '../utils/routeParams.js';
import { calculatePrayerSchedule } from '../services/prayerCalculationService.js';

const DEFAULT_IQAMAH = {
  subuh: 10,
  dzuhur: 10,
  ashar: 10,
  maghrib: 10,
  isya: 10,
};

const DEFAULT_CORRECTION = {
  subuh: 0,
  syuruq: 0,
  dzuhur: 0,
  ashar: 0,
  maghrib: 0,
  isya: 0,
};

type CorrectionKey = keyof typeof DEFAULT_CORRECTION;
type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ========================================
// AMBIL DATA TENANT
// ========================================

async function getTenant(tenantId: string) {
  const tenants = await sql`
    SELECT tenant_id, status
    FROM tenants
    WHERE tenant_id = ${tenantId}
    LIMIT 1
  `;

  return tenants.length > 0 ? tenants[0] : null;
}

// ========================================
// PASTIKAN PENGATURAN MASJID TERSEDIA
// ========================================

async function ensureSettings(tenantId: string) {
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
      correction_json
    )
    VALUES (
      ${tenantId},
      NULL,
      NULL,
      'Asia/Jakarta',
      20,
      18,
      'SHAFI',
      ${JSON.stringify(DEFAULT_IQAMAH)},
      ${JSON.stringify(DEFAULT_CORRECTION)}
    )
    ON CONFLICT (tenant_id) DO NOTHING
  `;
}

// ========================================
// AMBIL PENGATURAN JADWAL MASJID
// ========================================

async function getSettings(tenantId: string) {
  await ensureSettings(tenantId);

  const rows = await sql`
    SELECT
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
    FROM prayer_settings
    WHERE tenant_id = ${tenantId}
    LIMIT 1
  `;

  if (rows.length === 0) {
    return null;
  }

  const row = rows[0];

  // Baca pengaturan iqamah
  const iqamah = { ...DEFAULT_IQAMAH };

  try {
    const parsed = JSON.parse(String(row.iqamah_json));

    if (isRecord(parsed)) {
      for (const key of Object.keys(DEFAULT_IQAMAH) as Array<
        keyof typeof DEFAULT_IQAMAH
      >) {
        const value = parsed[key];

        if (
          typeof value === 'number' &&
          Number.isInteger(value) &&
          value >= 1 &&
          value <= 120
        ) {
          iqamah[key] = value;
        }
      }
    }
  } catch {
    // Gunakan pengaturan iqamah default.
  }

  // Baca koreksi waktu salat
  const correction = { ...DEFAULT_CORRECTION };

  try {
    const parsed = JSON.parse(String(row.correction_json));

    if (isRecord(parsed)) {
      for (const key of Object.keys(DEFAULT_CORRECTION) as CorrectionKey[]) {
        const value = parsed[key];

        if (
          typeof value === 'number' &&
          Number.isInteger(value) &&
          value >= -30 &&
          value <= 30
        ) {
          correction[key] = value;
        }
      }
    }
  } catch {
    // Gunakan koreksi waktu default.
  }

  return {
    tenantId,
    latitude: typeof row.latitude === 'number' ? row.latitude : null,
    longitude: typeof row.longitude === 'number' ? row.longitude : null,
    timezone: String(row.timezone || 'Asia/Jakarta'),
    calculationMethod: 'CUSTOM',
    fajrAngle: Number(row.fajr_angle ?? 20),
    ishaAngle: Number(row.isha_angle ?? 18),
    madhab: 'SHAFI',
    iqamah,
    correction,
    updatedAt: row.updated_at,
  };
}

// ========================================
// VALIDASI ZONA WAKTU
// ========================================

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('id-ID', {
      timeZone: timezone,
    });

    return true;
  } catch {
    return false;
  }
}

// ========================================
// TANGGAL BERDASARKAN ZONA WAKTU MASJID
// ========================================

function getDateInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

// ========================================
// VALIDASI FORMAT TANGGAL
// ========================================

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

// ========================================
// GET PENGATURAN JADWAL
// ========================================

export async function getPrayerSettings(req: Request, res: Response) {
  try {
    const tenantId = getSingleRouteParam(req.params.tenantId);

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID tidak valid',
      });
    }

    const tenant = await getTenant(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Masjid tidak ditemukan',
      });
    }

    if (tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Masjid sedang tidak aktif',
      });
    }

    return res.status(200).json({
      success: true,
      data: await getSettings(tenantId),
    });
  } catch (error) {
    console.error('Gagal mengambil pengaturan jadwal:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil pengaturan jadwal',
    });
  }
}

// ========================================
// UPDATE PENGATURAN JADWAL
// ========================================

export async function updatePrayerSettings(req: Request, res: Response) {
  try {
    const tenantId = getSingleRouteParam(req.params.tenantId);

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID tidak valid',
      });
    }

    const tenant = await getTenant(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Masjid tidak ditemukan',
      });
    }

    if (tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Masjid sedang tidak aktif',
      });
    }

    const current = await getSettings(tenantId);
    const body = isRecord(req.body) ? req.body : {};

    // Koordinat masjid
    const latitude =
      body.latitude !== undefined ? body.latitude : current?.latitude;

    const longitude =
      body.longitude !== undefined ? body.longitude : current?.longitude;

    if (
      typeof latitude !== 'number' ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      return res.status(400).json({
        success: false,
        message: 'Latitude harus berupa angka antara -90 dan 90',
      });
    }

    if (
      typeof longitude !== 'number' ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        success: false,
        message: 'Longitude harus berupa angka antara -180 dan 180',
      });
    }

    // Zona waktu
    const timezone =
      typeof body.timezone === 'string' && body.timezone.trim()
        ? body.timezone.trim()
        : current?.timezone ?? 'Asia/Jakarta';

    if (!isValidTimezone(timezone)) {
      return res.status(400).json({
        success: false,
        message: 'Zona waktu tidak valid',
      });
    }

    // Sudut perhitungan Adhan JS
    const fajrAngle =
      body.fajrAngle !== undefined ? body.fajrAngle : current?.fajrAngle ?? 20;

    const ishaAngle =
      body.ishaAngle !== undefined ? body.ishaAngle : current?.ishaAngle ?? 18;

    if (
      typeof fajrAngle !== 'number' ||
      !Number.isFinite(fajrAngle) ||
      fajrAngle <= 0 ||
      fajrAngle > 30
    ) {
      return res.status(400).json({
        success: false,
        message: 'Sudut Subuh harus lebih dari 0 sampai 30 derajat',
      });
    }

    if (
      typeof ishaAngle !== 'number' ||
      !Number.isFinite(ishaAngle) ||
      ishaAngle <= 0 ||
      ishaAngle > 30
    ) {
      return res.status(400).json({
        success: false,
        message: 'Sudut Isya harus lebih dari 0 sampai 30 derajat',
      });
    }

    // Pengaturan iqamah
    const iqamahInput = isRecord(body.iqamah)
      ? body.iqamah
      : current?.iqamah ?? DEFAULT_IQAMAH;

    if (!isRecord(iqamahInput)) {
      return res.status(400).json({
        success: false,
        message: 'Format iqamah tidak valid',
      });
    }

    const iqamah = { ...DEFAULT_IQAMAH };

    for (const key of Object.keys(DEFAULT_IQAMAH) as Array<
      keyof typeof DEFAULT_IQAMAH
    >) {
      const value = iqamahInput[key];

      if (
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 120
      ) {
        return res.status(400).json({
          success: false,
          message: `Durasi iqamah ${key.toUpperCase()} harus 1 sampai 120 menit`,
        });
      }

      iqamah[key] = value;
    }

    // Koreksi waktu salat
    const correctionInput =
      body.correction === undefined
        ? current?.correction ?? DEFAULT_CORRECTION
        : body.correction;

    if (!isRecord(correctionInput)) {
      return res.status(400).json({
        success: false,
        message: 'Format koreksi waktu tidak valid',
      });
    }

    const correction = { ...DEFAULT_CORRECTION };

    for (const key of Object.keys(DEFAULT_CORRECTION) as CorrectionKey[]) {
      const value =
        correctionInput[key] ??
        current?.correction?.[key] ??
        DEFAULT_CORRECTION[key];

      if (
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < -30 ||
        value > 30
      ) {
        return res.status(400).json({
          success: false,
          message: `Koreksi ${key.toUpperCase()} harus berupa bilangan bulat antara -30 sampai +30 menit`,
        });
      }

      correction[key] = value;
    }

    // Madhab tetap Syafi'i
    const madhab = 'SHAFI';

    // Simpan pengaturan dan hapus cache lama dalam satu transaksi
    await sql.transaction([
      sql`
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
          ${tenantId},
          ${latitude},
          ${longitude},
          ${timezone},
          ${fajrAngle},
          ${ishaAngle},
          ${madhab},
          ${JSON.stringify(iqamah)},
          ${JSON.stringify(correction)},
          CURRENT_TIMESTAMP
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
          updated_at = CURRENT_TIMESTAMP
      `,
      sql`
        DELETE FROM prayer_schedule_cache
        WHERE tenant_id = ${tenantId}
      `,
    ]);

    return res.status(200).json({
      success: true,
      message: 'Pengaturan jadwal berhasil disimpan',
      data: await getSettings(tenantId),
    });
  } catch (error) {
    console.error('Gagal menyimpan pengaturan jadwal:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan pengaturan jadwal',
    });
  }
}

// ========================================
// GET JADWAL SHOLAT HASIL ADHAN JS
// ========================================

export async function getPrayerSchedule(req: Request, res: Response) {
  try {
    const tenantId = getSingleRouteParam(req.params.tenantId);

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID tidak valid',
      });
    }

    const tenant = await getTenant(tenantId);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: 'Masjid tidak ditemukan',
      });
    }

    if (tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Masjid sedang tidak aktif',
      });
    }

    const settings = await getSettings(tenantId);

    if (
      settings?.latitude === null ||
      settings?.latitude === undefined ||
      settings?.longitude === null ||
      settings?.longitude === undefined
    ) {
      return res.status(409).json({
        success: false,
        message: 'Koordinat masjid belum diatur melalui Dashboard Admin',
      });
    }

    // Tanggal jadwal
    const requestedDate = getSingleRouteParam(req.query.date);
    const prayerDate = requestedDate || getDateInTimezone(settings.timezone);

    if (!isValidDate(prayerDate)) {
      return res.status(400).json({
        success: false,
        message: 'Format tanggal harus YYYY-MM-DD',
      });
    }

    const forceRefresh = getSingleRouteParam(req.query.refresh) === 'true';

    // Cek cache jadwal
    if (!forceRefresh) {
      const cached = await sql`
        SELECT schedule_json
        FROM prayer_schedule_cache
        WHERE tenant_id = ${tenantId}
          AND prayer_date = ${prayerDate}
        LIMIT 1
      `;

      if (cached.length > 0 && cached[0].schedule_json) {
        return res.status(200).json({
          success: true,
          source: 'cache',
          data: JSON.parse(String(cached[0].schedule_json)),
        });
      }
    }

    // Hitung jadwal dengan Adhan JS
    const schedule = calculatePrayerSchedule({
      latitude: settings.latitude,
      longitude: settings.longitude,
      date: prayerDate,
      timezone: settings.timezone,
      fajrAngle: settings.fajrAngle,
      ishaAngle: settings.ishaAngle,
      iqamah: settings.iqamah,
      correction: settings.correction,
    });

    // Simpan hasil perhitungan ke cache Neon
    await sql`
      INSERT INTO prayer_schedule_cache (
        tenant_id,
        prayer_date,
        schedule_json,
        fetched_at
      )
      VALUES (
        ${tenantId},
        ${prayerDate},
        ${JSON.stringify(schedule)},
        CURRENT_TIMESTAMP
      )
      ON CONFLICT (tenant_id, prayer_date) DO UPDATE SET
        schedule_json = EXCLUDED.schedule_json,
        fetched_at = CURRENT_TIMESTAMP
    `;

    return res.status(200).json({
      success: true,
      source: 'adhan-js',
      data: schedule,
    });
  } catch (error) {
    console.error('Gagal menghitung jadwal sholat:', error);

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : 'Gagal menghitung jadwal sholat',
    });
  }
}
