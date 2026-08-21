import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { getWorkOrdersList, createWorkOrder, changeWorkOrderStatus } from './work-order.controller.js';

const router = Router();

// Protect all endpoints with authentication
router.use(authenticate);

// GET /api/work-orders - accessible by Admin, Warehouse, Sales
router.get('/', authorize('admin', 'warehouse', 'sales'), getWorkOrdersList);

// POST /api/work-orders - Admin only
router.post('/', authorize('admin'), createWorkOrder);

// PATCH /api/work-orders/:id - accessible by Admin, Warehouse
router.patch('/:id', authorize('admin', 'warehouse'), changeWorkOrderStatus);

export default router;
