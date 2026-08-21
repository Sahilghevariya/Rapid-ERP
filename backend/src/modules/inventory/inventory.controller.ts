import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.js';
import { findInventory } from '../../db/inventory.db.js';
import { getPool, isPgConnected } from '../../db/index.js';
import crypto from 'crypto';

/**
 * GET /api/inventory
 */
export const getInventoryList = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit as string) || 15));
    const search = req.query.search ? String(req.query.search).trim() : undefined;
    const location = req.query.location ? String(req.query.location).trim() : undefined;

    const result = await findInventory({
      page,
      limit,
      search,
      location,
    });

    return res.json(result);
  } catch (err: any) {
    console.error('[InventoryController] getInventoryList error:', err);
    return res.status(500).json({ message: 'Failed to retrieve inventory records.' });
  }
};

/**
 * POST /api/inventory/test-reset
 */
export const resetInventoryForTest = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const { product_id, location, batch, physical_quantity } = req.body;
    const pool = getPool();
    const qty = parseInt(physical_quantity);

    if (pool && isPgConnected()) {
      // Check if row exists
      const checkRes = await pool.query(
        `SELECT id FROM inventory WHERE product_id = $1 AND location = $2 AND batch = $3`,
        [product_id, location, batch]
      );

      if (checkRes.rows.length > 0) {
        await pool.query(
          `UPDATE inventory
           SET physical_quantity = $1, reserved_quantity = 0, updated_at = CURRENT_TIMESTAMP
           WHERE product_id = $2 AND location = $3 AND batch = $4`,
          [qty, product_id, location, batch]
        );
      } else {
        await pool.query(
          `INSERT INTO inventory (id, product_id, location, batch, physical_quantity, reserved_quantity)
           VALUES ($1, $2, $3, $4, $5, 0)`,
          [crypto.randomUUID(), product_id, location, batch, qty]
        );
      }
    } else {
      // Memory fallback
      const { memoryInventory } = await import('../../db/inventory.db.js');
      const idx = memoryInventory.findIndex(
        (i) => i.product_id === product_id && i.location === location && i.batch === batch
      );
      if (idx !== -1) {
        memoryInventory[idx].physical_quantity = qty;
        memoryInventory[idx].reserved_quantity = 0;
      } else {
        memoryInventory.push({
          id: crypto.randomUUID(),
          product_id,
          location,
          batch,
          physical_quantity: qty,
          reserved_quantity: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
    }

    return res.json({ message: 'Inventory reset successfully.' });
  } catch (err: any) {
    console.error('[InventoryController] resetInventoryForTest error:', err);
    return res.status(500).json({ message: 'Failed to reset inventory.' });
  }
};
