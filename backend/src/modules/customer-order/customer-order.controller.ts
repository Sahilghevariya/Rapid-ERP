import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.js';
import { findCustomerOrders, insertCustomerOrder } from '../../db/customerorder.db.js';
import { getPool, isPgConnected } from '../../db/index.js';
import { memoryInventory } from '../../db/inventory.db.js';

/**
 * GET /api/customer-orders
 */
export const getCustomerOrdersList = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit as string) || 10));
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const result = await findCustomerOrders({ page, limit, search });
    return res.json(result);
  } catch (err: any) {
    console.error('[CustomerOrderController] getCustomerOrdersList error:', err);
    return res.status(500).json({ message: 'Failed to retrieve customer orders.' });
  }
};

/**
 * POST /api/customer-orders
 */
export const createCustomerOrder = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  const pool = getPool();
  const userId = req.user?.id || '';

  try {
    const { customer_id, product_id, location, batch, quantity } = req.body;

    if (!customer_id || !product_id || !location || !batch || !quantity) {
      return res.status(400).json({ message: 'All fields (customer_id, product_id, location, batch, quantity) are required.' });
    }

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Quantity must be a positive integer.' });
    }

    if (pool && isPgConnected()) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // 1. Pessimistic row locking on the specific inventory item to prevent double-reservation races
        const invRes = await client.query(
          `SELECT * FROM inventory
           WHERE product_id = $1 AND location = $2 AND batch = $3
           FOR UPDATE`,
          [product_id, location, batch]
        );

        const inv = invRes.rows[0];
        if (!inv) {
          await client.query('ROLLBACK');
          return res.status(400).json({ message: 'No inventory record found for this product, location, and batch.' });
        }

        const available = inv.physical_quantity - inv.reserved_quantity;
        if (available < qty) {
          await client.query('ROLLBACK');
          return res.status(400).json({
            message: `Insufficient available inventory for reservation. Available: ${available}, Requested: ${qty}.`
          });
        }

        // 2. Increment reserved quantity in inventory
        await client.query(
          `UPDATE inventory
           SET reserved_quantity = reserved_quantity + $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [qty, inv.id]
        );

        // 3. Create the customer order
        const newOrder = await insertCustomerOrder({
          customer_id,
          product_id,
          location,
          batch,
          quantity: qty,
          status: 'Reserved',
          created_by: userId,
        });

        await client.query('COMMIT');
        return res.status(201).json(newOrder);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      // Memory fallback logic
      const inv = memoryInventory.find(
        (i) => i.product_id === product_id && i.location === location && i.batch === batch
      );

      if (!inv) {
        return res.status(400).json({ message: 'No inventory record found for this product, location, and batch.' });
      }

      const available = inv.physical_quantity - inv.reserved_quantity;
      if (available < qty) {
        return res.status(400).json({ message: `Insufficient available inventory. Available: ${available}` });
      }

      inv.reserved_quantity += qty;

      const newOrder = await insertCustomerOrder({
        customer_id,
        product_id,
        location,
        batch,
        quantity: qty,
        status: 'Reserved',
        created_by: userId,
      });

      return res.status(201).json(newOrder);
    }
  } catch (err: any) {
    console.error('[CustomerOrderController] createCustomerOrder error:', err);
    return res.status(500).json({ message: 'Failed to create customer order reservation.' });
  }
};
