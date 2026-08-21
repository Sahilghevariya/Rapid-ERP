import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.js';
import { findTransfers, findTransferById, insertTransfer, updateTransferStatus } from '../../db/transfer.db.js';
import { getPool, isPgConnected } from '../../db/index.js';
import { memoryInventory } from '../../db/inventory.db.js';
import crypto from 'crypto';

/**
 * GET /api/transfers
 */
export const getTransfersList = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit as string) || 10));
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const result = await findTransfers({ page, limit, search });
    return res.json(result);
  } catch (err: any) {
    console.error('[TransferController] getTransfersList error:', err);
    return res.status(500).json({ message: 'Failed to retrieve stock transfers.' });
  }
};

/**
 * POST /api/transfers
 */
export const createTransfer = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  try {
    const { source_location, destination_location, product_id, batch, quantity } = req.body;

    if (!source_location || !destination_location || !product_id || !batch || !quantity) {
      return res.status(400).json({ message: 'All fields (source_location, destination_location, product_id, batch, quantity) are required.' });
    }

    if (source_location === destination_location) {
      return res.status(400).json({ message: 'Source and destination locations must be different.' });
    }

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Quantity must be a positive integer.' });
    }

    const newTransfer = await insertTransfer({
      source_location: String(source_location).trim(),
      destination_location: String(destination_location).trim(),
      product_id,
      batch: String(batch).trim(),
      quantity: qty,
      status: 'Requested',
    });

    return res.status(201).json(newTransfer);
  } catch (err: any) {
    console.error('[TransferController] createTransfer error:', err);
    return res.status(500).json({ message: 'Failed to request stock transfer.' });
  }
};

/**
 * POST /api/transfers/:id/dispatch
 */
export const dispatchTransfer = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  const pool = getPool();
  const id = req.params.id as string;

  try {
    const transfer = await findTransferById(id);
    if (!transfer) {
      return res.status(404).json({ message: 'Transfer request not found.' });
    }

    if (transfer.status !== 'Requested') {
      return res.status(400).json({ message: `Cannot dispatch transfer in '${transfer.status}' status.` });
    }

    if (pool && isPgConnected()) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // 1. Lock source inventory row
        const invRes = await client.query(
          `SELECT * FROM inventory
           WHERE product_id = $1 AND location = $2 AND batch = $3
           FOR UPDATE`,
          [transfer.product_id, transfer.source_location, transfer.batch]
        );

        const sourceInv = invRes.rows[0];
        if (!sourceInv) {
          await client.query('ROLLBACK');
          return res.status(400).json({ message: 'No inventory record found at source location for this product and batch.' });
        }

        const available = sourceInv.physical_quantity - sourceInv.reserved_quantity;
        if (available < transfer.quantity) {
          await client.query('ROLLBACK');
          return res.status(400).json({ message: `Insufficient available inventory at source. Available: ${available}, Required: ${transfer.quantity}.` });
        }

        // 2. Reduce source inventory
        await client.query(
          `UPDATE inventory
           SET physical_quantity = physical_quantity - $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [transfer.quantity, sourceInv.id]
        );

        // 3. Update transfer status
        await client.query(
          `UPDATE internal_transfers SET status = 'Dispatched' WHERE id = $1`,
          [id]
        );

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      // Memory fallback
      const sourceInv = memoryInventory.find(
        (inv) =>
          inv.product_id === transfer.product_id &&
          inv.location === transfer.source_location &&
          inv.batch === transfer.batch
      );

      if (!sourceInv) {
        return res.status(400).json({ message: 'No inventory record found at source location.' });
      }

      const available = sourceInv.physical_quantity - sourceInv.reserved_quantity;
      if (available < transfer.quantity) {
        return res.status(400).json({ message: `Insufficient available inventory. Available: ${available}` });
      }

      sourceInv.physical_quantity -= transfer.quantity;
      await updateTransferStatus(id, 'Dispatched');
    }

    return res.json({ message: 'Stock successfully dispatched.' });
  } catch (err: any) {
    console.error('[TransferController] dispatchTransfer error:', err);
    return res.status(500).json({ message: 'Failed to dispatch transfer.' });
  }
};

/**
 * POST /api/transfers/:id/receive
 */
export const receiveTransfer = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
  const pool = getPool();
  const id = req.params.id as string;

  try {
    const transfer = await findTransferById(id);
    if (!transfer) {
      return res.status(404).json({ message: 'Transfer request not found.' });
    }

    if (transfer.status === 'Received') {
      return res.status(400).json({ message: 'This transfer has already been received.' });
    }

    if (transfer.status !== 'Dispatched') {
      return res.status(400).json({ message: 'Cannot receive a transfer that has not been dispatched.' });
    }

    if (pool && isPgConnected()) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Check if destination inventory record exists. If not, create it first
        const checkRes = await client.query(
          `SELECT id FROM inventory WHERE product_id = $1 AND location = $2 AND batch = $3`,
          [transfer.product_id, transfer.destination_location, transfer.batch]
        );

        if (checkRes.rows.length === 0) {
          await client.query(
            `INSERT INTO inventory (id, product_id, location, batch, physical_quantity, reserved_quantity)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [crypto.randomUUID(), transfer.product_id, transfer.destination_location, transfer.batch, 0, 0]
          );
        }

        // Lock destination inventory row
        const destInvRes = await client.query(
          `SELECT * FROM inventory
           WHERE product_id = $1 AND location = $2 AND batch = $3
           FOR UPDATE`,
          [transfer.product_id, transfer.destination_location, transfer.batch]
        );

        const destInv = destInvRes.rows[0];

        // Update physical quantity
        await client.query(
          `UPDATE inventory
           SET physical_quantity = physical_quantity + $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [transfer.quantity, destInv.id]
        );

        // Update transfer status
        await client.query(
          `UPDATE internal_transfers SET status = 'Received' WHERE id = $1`,
          [id]
        );

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      // Memory fallback
      let destInv = memoryInventory.find(
        (inv) =>
          inv.product_id === transfer.product_id &&
          inv.location === transfer.destination_location &&
          inv.batch === transfer.batch
      );

      if (!destInv) {
        destInv = {
          id: crypto.randomUUID(),
          product_id: transfer.product_id,
          location: transfer.destination_location,
          batch: transfer.batch,
          physical_quantity: 0,
          reserved_quantity: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        memoryInventory.push(destInv);
      }

      destInv.physical_quantity += transfer.quantity;
      await updateTransferStatus(id, 'Received');
    }

    return res.json({ message: 'Stock successfully received at destination.' });
  } catch (err: any) {
    console.error('[TransferController] receiveTransfer error:', err);
    return res.status(500).json({ message: 'Failed to receive transfer.' });
  }
};
