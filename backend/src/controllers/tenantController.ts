import type { Request, Response } from 'express';
import sql from '../config/neon.js';
import { getSingleRouteParam } from '../utils/routeParams.js';

// Mengambil seluruh data masjid
export async function getTenants(_req: Request, res: Response) {
  try {
    const tenants = await sql`
      SELECT
        tenant_id AS "tenantId",
        mosque_name AS "mosqueName",
        mosque_address AS "mosqueAddress",
        logo_url AS "logoUrl",
        background_url AS "backgroundUrl",
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM tenants
      ORDER BY mosque_name ASC
    `;

    return res.status(200).json({
      success: true,
      total: tenants.length,
      data: tenants,
    });
  } catch (error) {
    console.error('Gagal mengambil daftar tenant:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar masjid',
    });
  }
}

// Mengambil detail satu masjid
export async function getTenantById(req: Request, res: Response) {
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
        tenant_id AS "tenantId",
        mosque_name AS "mosqueName",
        mosque_address AS "mosqueAddress",
        logo_url AS "logoUrl",
        background_url AS "backgroundUrl",
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM tenants
      WHERE tenant_id = ${tenantId}
      LIMIT 1
    `;

    if (tenants.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Masjid tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      data: tenants[0],
    });
  } catch (error) {
    console.error('Gagal mengambil detail tenant:', error);

    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data masjid',
    });
  }
}
