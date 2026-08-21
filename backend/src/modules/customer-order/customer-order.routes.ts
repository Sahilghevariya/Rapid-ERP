import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { getCustomerOrdersList, createCustomerOrder } from './customer-order.controller.js';

const router = Router();

// Protect all endpoints with authentication
router.use(authenticate);

// GET /api/customer-orders - Admin, Sales
router.get('/', authorize('admin', 'sales'), getCustomerOrdersList);

// POST /api/customer-orders - Admin, Sales
router.post('/', authorize('admin', 'sales'), createCustomerOrder);

export default router;
