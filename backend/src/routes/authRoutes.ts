import { Router } from 'express';
import { login } from '../controllers/authController.js';
import neonRateLimit from '../utils/neonRateLimit.js';

const router = Router();

router.post('/login', neonRateLimit, login);

export default router;
