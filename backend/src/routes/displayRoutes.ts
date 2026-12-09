import { Router } from 'express';

import {
  getDisplayConfig,
  updateDisplayConfig,
} from '../controllers/displayController.js';

import authMiddleware from '../utils/authMiddleware.js';

const router = Router();

router.get('/:tenantId', getDisplayConfig);
router.put('/:tenantId', authMiddleware, updateDisplayConfig);

export default router;
