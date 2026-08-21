import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { getTransfersList, createTransfer, dispatchTransfer, receiveTransfer } from './transfer.controller.js';

const router = Router();

// Protect all endpoints with authentication
router.use(authenticate);

// GET /api/transfers - Admin, Warehouse
router.get('/', authorize('admin', 'warehouse'), getTransfersList);

// POST /api/transfers - Admin, Warehouse
router.post('/', authorize('admin', 'warehouse'), createTransfer);

// POST /api/transfers/:id/dispatch - Admin, Warehouse
router.post('/:id/dispatch', authorize('admin', 'warehouse'), dispatchTransfer);

// POST /api/transfers/:id/receive - Admin, Warehouse
router.post('/:id/receive', authorize('admin', 'warehouse'), receiveTransfer);

export default router;
