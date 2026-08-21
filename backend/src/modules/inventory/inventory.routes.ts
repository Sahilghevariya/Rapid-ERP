import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import {
  getInventorySummary,
  getLowStockProducts,
} from '../product/product.controller.js';
import { getInventoryList, resetInventoryForTest } from './inventory.controller.js';

const router = Router();

// Protect all endpoints with authentication
router.use(authenticate);

// GET /api/inventory
router.get('/', authorize('admin', 'warehouse'), getInventoryList);

// POST /api/inventory/test-reset
router.post('/test-reset', authorize('admin'), resetInventoryForTest);

// GET /api/inventory/summary
router.get('/summary', authorize('admin', 'warehouse'), getInventorySummary);

// GET /api/inventory/low-stock
router.get('/low-stock', authorize('admin', 'warehouse'), getLowStockProducts);

export default router;
