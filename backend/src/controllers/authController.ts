import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import sql from '../config/neon.js';

async function recordFailedLogin(ipAddress: string) {
  await sql`
    INSERT INTO login_attempts (
      ip_address,
      attempts,
      window_started_at,
      blocked_until
    )
    VALUES (
      ${ipAddress},
      1,
      NOW(),
      NULL
    )
    ON CONFLICT (ip_address)
    DO UPDATE SET
      attempts = CASE
        WHEN login_attempts.window_started_at
          <= NOW() - INTERVAL '15 minutes'
          THEN 1
        ELSE login_attempts.attempts + 1
      END,

      window_started_at = CASE
        WHEN login_attempts.window_started_at
          <= NOW() - INTERVAL '15 minutes'
          THEN NOW()
        ELSE login_attempts.window_started_at
      END,

      blocked_until = CASE
        WHEN login_attempts.window_started_at
          <= NOW() - INTERVAL '15 minutes'
          THEN NULL
        WHEN login_attempts.attempts >= 4
          THEN NOW() + INTERVAL '15 minutes'
        ELSE login_attempts.blocked_until
      END
  `;
}

export async function login(req: Request, res: Response) {
  try {
    const ipAddress = req.ip;

    if (!ipAddress) {
      res.status(400).json({
        success: false,
        message: 'Alamat IP tidak dapat dikenali',
      });
      return;
    }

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

    let passwordValid = false;

    if (
      typeof username === 'string' &&
      typeof password === 'string' &&
      username === adminUsername
    ) {
      passwordValid = await bcrypt.compare(password, adminPasswordHash);
    }

    if (!passwordValid) {
      await recordFailedLogin(ipAddress);
      res.status(401).json({
        success: false,
        message: 'Username atau password salah',
      });
      return;
    }

    // Hapus catatan kegagalan setelah login berhasil.
    await sql`
      DELETE FROM login_attempts
      WHERE ip_address = ${ipAddress}    `;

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
