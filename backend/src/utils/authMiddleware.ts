import type { RequestHandler } from 'express';
import { jwtVerify } from 'jose';

const authMiddleware: RequestHandler = async (req, res, next) => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    res.status(500).json({
      success: false,
      message: 'Konfigurasi autentikasi server belum lengkap',
    });
    return;
  }

  const authorization = req.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      message: 'Silakan login terlebih dahulu',
    });
    return;
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Token autentikasi tidak ditemukan',
    });
    return;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(jwtSecret),
      {
        algorithms: ['HS256'],
      }
    );

    if (payload.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Anda tidak memiliki hak akses',
      });
      return;
    }

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Sesi login tidak valid atau sudah kedaluwarsa',
    });
  }
};

export default authMiddleware;
