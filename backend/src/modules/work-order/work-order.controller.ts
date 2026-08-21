import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.js';
import { findWorkOrders, insertWorkOrder, updateWorkOrderStatus } from '../../db/workorder.db.js';
import { getPool, isPgConnected } from '../../db/index.js';
import { memoryInventory } from '../../db/inventory.db.js';

/**
 * GET /api/work-orders
 */
export const getWorkOrdersList = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit as string) || 10));
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const result = await findWorkOrders({ page, limit, search });

    // Calculate material shortage dynamically for each work order
    const pool = getPool();
    const resolvedData = await Promise.all(
      result.data.map(async (wo) => {
        let availableQty = 0;

        if (pool && isPgConnected()) {
          const invRes = await pool.query(
            `SELECT COALESCE(SUM(physical_quantity - reserved_quantity), 0)::int AS available
             FROM inventory
             WHERE product_id = $1 AND location = $2`,
            [wo.product_id, wo.location]
          );
          availableQty = invRes.rows[0]?.available || 0;
        } else {
          // Memory fallback
          availableQty = memoryInventory
            .filter((inv) => inv.product_id === wo.product_id && inv.location === wo.location)
            .reduce((sum, inv) => sum + (inv.physical_quantity - inv.reserved_quantity), 0);
        }

        const shortage = Math.max(0, wo.required_quantity - availableQty);

        return {
          ...wo,
          available_quantity: availableQty,
          shortage,
        };
      })
    );

    return res.json({
      data: resolvedData,
      total: result.total,
      page: result.page,
      limit: result.limit,
    });
  } catch (err: any) {
    console.error('[WorkOrderController] getWorkOrdersList error:', err);
    return res.status(500).json({ message: 'Failed to retrieve work orders.' });
  }
};

/**
 * POST /api/work-orders
 */
export const createWorkOrder = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const { location, product_id, required_quantity, assigned_user_id } = req.body;

    if (!location || !product_id || !required_quantity || !assigned_user_id) {
      return res.status(400).json({ message: 'All fields (location, product_id, required_quantity, assigned_user_id) are required.' });
    }

    const qty = parseInt(required_quantity);
    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Required quantity must be a positive integer.' });
    }

    const newOrder = await insertWorkOrder({
      location: String(location).trim(),
      product_id,
      required_quantity: qty,
      assigned_user_id,
      status: 'Assigned',
    });

    return res.status(201).json(newOrder);
  } catch (err: any) {
    console.error('[WorkOrderController] createWorkOrder error:', err);
    return res.status(500).json({ message: 'Failed to create work order.' });
  }
};

/**
 * PATCH /api/work-orders/:id
 */
export const changeWorkOrderStatus = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    if (!status || !['Assigned', 'In Progress', 'Completed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Allowed values: Assigned, In Progress, Completed.' });
    }

    const updated = await updateWorkOrderStatus(id, status);
    if (!updated) {
      return res.status(404).json({ message: 'Work order not found.' });
    }

    return res.json(updated);
  } catch (err: any) {
    console.error('[WorkOrderController] changeWorkOrderStatus error:', err);
    return res.status(500).json({ message: 'Failed to update work order status.' });
  }
};
