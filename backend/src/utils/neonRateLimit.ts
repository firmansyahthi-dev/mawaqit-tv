import type { RequestHandler } from 'express';
import sql from '../config/neon.js';

const neonRateLimit: RequestHandler = async (req, res, next) => {
  const ipAddress = req.ip;

  if (!ipAddress) {
    res.status(400).json({
      success: false,
      message: 'Alamat IP tidak dapat dikenali',
    });
    return;
  }

  try {
    const result = await sql`
      SELECT blocked_until
      FROM login_attempts
      WHERE ip_address = ${ipAddress}
        AND blocked_until > NOW()
      LIMIT 1
    `;

    if (result.length > 0) {
      res.status(429).json({
        success: false,
        message:
          'Terlalu banyak percobaan login. Silakan coba kembali dalam 15 menit.',
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Neon rate limit error:', error);

    res.status(503).json({
      success: false,
      message: 'Layanan login sementara tidak tersedia. Silakan coba kembali.',
    });
  }
};

export default neonRateLimit;
