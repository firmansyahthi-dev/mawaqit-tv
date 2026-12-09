import { Router } from 'express';

import {
  getPrayerSettings,
  updatePrayerSettings,
  getPrayerSchedule,
} from '../controllers/prayerController.js';

import authMiddleware from '../utils/authMiddleware.js';

const router = Router();

// Membaca pengaturan jadwal per tenant
router.get('/:tenantId/settings', getPrayerSettings);

// Menyimpan koordinat dan pengaturan iqamah (wajib login)
router.put('/:tenantId/settings', authMiddleware, updatePrayerSettings);

// Menghitung jadwal secara lokal dengan Adhan JS
router.get('/:tenantId/schedule', getPrayerSchedule);

export default router;
