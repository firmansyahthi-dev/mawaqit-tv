import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';

export async function login(req: Request, res: Response) {
  try {
    const { username, password } = req.body;

    const adminUsername = process.env.ADMIN_USERNAME;
    const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;
    const jwtSecret = process.env.JWT_SECRET;

    if (!adminUsername || !adminPasswordHash || !jwtSecret) {
      res.status(500).json({
        success: false,
        message: 'Konfigurasi autentikasi server belum lengkap',
      });
      return;
    }

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      username !== adminUsername
    ) {
      res.status(401).json({
        success: false,
        message: 'Username atau password salah',
      });
      return;
    }

    const passwordValid = await bcrypt.compare(password, adminPasswordHash);

    if (!passwordValid) {
      res.status(401).json({
        success: false,
        message: 'Username atau password salah',
      });
      return;
    }

    const token = await new SignJWT({
      role: 'admin',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(new TextEncoder().encode(jwtSecret));

    res.status(200).json({
      success: true,
      message: 'Login berhasil',
      token,
    });
  } catch (error) {
    console.error('Login error:', error);

    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat login',
    });
  }
}
