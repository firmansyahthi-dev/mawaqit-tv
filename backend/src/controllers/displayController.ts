import type { Request, Response } from 'express';
import sql from '../config/neon.js';
import { getSingleRouteParam } from '../utils/routeParams.js';

// Mengambil konfigurasi Display
export async function getDisplayConfig(req: Request, res: Response) {
  try {
    const tenantId = getSingleRouteParam(req.params.tenantId);

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID tidak valid',
      });
    }

    const tenants = await sql`
      SELECT
        t.tenant_id AS "tenantId",
        t.mosque_name AS "mosqueName",
        t.mosque_address AS "mosqueAddress",
        t.status,
        d.logo_url AS "logoUrl",
        d.background_url AS "backgroundUrl",
        d.running_texts_json AS "runningTextsJson",
        d.theme_json AS "themeJson",
        d.settings_json AS "settingsJson",
        d.audio_json AS "audioJson"
      FROM tenants t
      LEFT JOIN display_settings d
        ON t.tenant_id = d.tenant_id
      WHERE t.tenant_id = ${tenantId}
      LIMIT 1
    `;

    if (tenants.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Masjid tidak ditemukan',
      });
    }

    const tenant = tenants[0];

    if (tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Masjid sedang tidak aktif',
      });
    }

    if (!tenant.runningTextsJson) {
      return res.status(404).json({
        success: false,
        message: 'Konfigurasi Display belum tersedia',
      });
    }

    const config = {
      tenantId: tenant.tenantId,
      mosqueName: tenant.mosqueName,
      mosqueAddress: tenant.mosqueAddress,
      logoUrl: tenant.logoUrl,
      backgroundUrl: tenant.backgroundUrl,
      runningTexts: JSON.parse(String(tenant.runningTextsJson)),
      theme: JSON.parse(String(tenant.themeJson)),
      settings: JSON.parse(String(tenant.settingsJson)),
      audio: JSON.parse(String(tenant.audioJson)),
    };

    return res.status(200).json({
      success: true,
      data: config,
    });
  } catch (error) {
    console.error('Gagal mengambil konfigurasi Display:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil konfigurasi Display',
    });
  }
}

// Memperbarui konfigurasi Display
export async function updateDisplayConfig(req: Request, res: Response) {
  try {
    const tenantId = getSingleRouteParam(req.params.tenantId);

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID tidak valid',
      });
    }

    const body = (req.body ?? {}) as Record<string, unknown>;

    const has = (key: string) =>
      Object.prototype.hasOwnProperty.call(body, key);

    const isObject = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null && !Array.isArray(value);

    // Ambil konfigurasi masjid saat ini
    const tenants = await sql`
      SELECT
        t.tenant_id AS "tenantId",
        t.mosque_name AS "mosqueName",
        t.mosque_address AS "mosqueAddress",
        t.status,
        d.logo_url AS "logoUrl",
        d.background_url AS "backgroundUrl",
        d.running_texts_json AS "runningTextsJson",
        d.theme_json AS "themeJson",
        d.settings_json AS "settingsJson",
        d.audio_json AS "audioJson"
      FROM tenants t
      LEFT JOIN display_settings d
        ON t.tenant_id = d.tenant_id
      WHERE t.tenant_id = ${tenantId}
      LIMIT 1
    `;

    if (tenants.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Masjid tidak ditemukan',
      });
    }

    const tenant = tenants[0];

    if (tenant.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Masjid sedang tidak aktif',
      });
    }

    if (!tenant.runningTextsJson) {
      return res.status(404).json({
        success: false,
        message: 'Konfigurasi Display belum tersedia',
      });
    }

    // Identitas masjid
    const mosqueNameValue = has('mosqueName')
      ? body.mosqueName
      : tenant.mosqueName;

    const mosqueAddressValue = has('mosqueAddress')
      ? body.mosqueAddress
      : tenant.mosqueAddress;

    if (typeof mosqueNameValue !== 'string' || mosqueNameValue.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Nama masjid tidak valid',
      });
    }

    if (mosqueAddressValue !== null && typeof mosqueAddressValue !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Alamat masjid tidak valid',
      });
    }

    // Logo dan background
    const logoUrlValue = has('logoUrl') ? body.logoUrl : tenant.logoUrl;

    const backgroundUrlValue = has('backgroundUrl')
      ? body.backgroundUrl
      : tenant.backgroundUrl;

    if (logoUrlValue !== null && typeof logoUrlValue !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Logo URL tidak valid',
      });
    }

    if (backgroundUrlValue !== null && typeof backgroundUrlValue !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Background URL tidak valid',
      });
    }

    // Ambil konfigurasi sebelumnya
    const runningTexts = has('runningTexts')
      ? body.runningTexts
      : JSON.parse(String(tenant.runningTextsJson));

    const theme = has('theme')
      ? body.theme
      : JSON.parse(String(tenant.themeJson));

    const settings = has('settings')
      ? body.settings
      : JSON.parse(String(tenant.settingsJson));

    const audio = has('audio')
      ? body.audio
      : JSON.parse(String(tenant.audioJson));

    // Validasi konfigurasi
    if (
      !Array.isArray(runningTexts) ||
      !runningTexts.every((item) => typeof item === 'string')
    ) {
      return res.status(400).json({
        success: false,
        message: 'Format running text tidak valid',
      });
    }

    if (!isObject(theme) || !isObject(settings) || !isObject(audio)) {
      return res.status(400).json({
        success: false,
        message: 'Format konfigurasi Display tidak valid',
      });
    }

    // Simpan perubahan dalam satu transaksi
    await sql.transaction([
      sql`
        UPDATE tenants
        SET
          mosque_name = ${mosqueNameValue},
          mosque_address = ${mosqueAddressValue},
          updated_at = CURRENT_TIMESTAMP
        WHERE tenant_id = ${tenantId}
      `,
      sql`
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
          ${tenantId},
          ${logoUrlValue},
          ${backgroundUrlValue},
          ${JSON.stringify(runningTexts)},
          ${JSON.stringify(theme)},
          ${JSON.stringify(settings)},
          ${JSON.stringify(audio)},
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (tenant_id) DO UPDATE SET
          logo_url = EXCLUDED.logo_url,
          background_url = EXCLUDED.background_url,
          running_texts_json = EXCLUDED.running_texts_json,
          theme_json = EXCLUDED.theme_json,
          settings_json = EXCLUDED.settings_json,
          audio_json = EXCLUDED.audio_json,
          updated_at = CURRENT_TIMESTAMP
      `,
    ]);

    return res.status(200).json({
      success: true,
      message: 'Konfigurasi Display berhasil disimpan',
      data: {
        tenantId,
        mosqueName: mosqueNameValue,
        mosqueAddress: mosqueAddressValue,
        logoUrl: logoUrlValue,
        backgroundUrl: backgroundUrlValue,
        runningTexts,
        theme,
        settings,
        audio,
      },
    });
  } catch (error) {
    console.error('Gagal menyimpan konfigurasi Display:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan konfigurasi Display',
    });
  }
}
