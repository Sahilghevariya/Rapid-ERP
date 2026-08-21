import crypto from 'crypto';
import { getPool, isPgConnected } from './index.js';

export interface InternalTransfer {
  id: string;
  source_location: string;
  destination_location: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  batch: string;
  quantity: number;
  status: 'Requested' | 'Dispatched' | 'Received';
  created_at: string;
}

export const memoryTransfers: InternalTransfer[] = [];

/**
 * Initialize transfers table
 */
export const initTransferTables = async (): Promise<void> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    try {
      const client = await pool.connect();
      await client.query(`
        CREATE TABLE IF NOT EXISTS internal_transfers (
          id VARCHAR(36) PRIMARY KEY,
          source_location VARCHAR(100) NOT NULL,
          destination_location VARCHAR(100) NOT NULL,
          product_id VARCHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          batch VARCHAR(100) NOT NULL,
          quantity INTEGER NOT NULL CHECK (quantity > 0),
          status VARCHAR(20) NOT NULL DEFAULT 'Requested' CHECK (status IN ('Requested','Dispatched','Received')),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_transfers_product ON internal_transfers(product_id);
      `);
      client.release();
    } catch (err: any) {
      console.warn('[TransferDB] Error initializing internal transfers table:', err.message);
    }
  }
};

/**
 * Find transfers with pagination
 */
export const findTransfers = async (params: {
  page: number;
  limit: number;
  search?: string;
}): Promise<{ data: InternalTransfer[]; total: number; page: number; limit: number }> => {
  const page = Math.max(1, params.page);
  const limit = Math.max(1, Math.min(100, params.limit));
  const offset = (page - 1) * limit;

  const pool = getPool();
  if (pool && isPgConnected()) {
    try {
      const whereClauses: string[] = [];
      const values: any[] = [];
      let valIdx = 1;

      if (params.search) {
        whereClauses.push(`(p.name ILIKE $${valIdx} OR p.sku ILIKE $${valIdx} OR t.source_location ILIKE $${valIdx} OR t.destination_location ILIKE $${valIdx})`);
        values.push(`%${params.search}%`);
        valIdx++;
      }

      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM internal_transfers t JOIN products p ON t.product_id = p.id ${whereSql}`,
        values
      );
      const total = countRes.rows[0]?.total || 0;

      const dataRes = await pool.query(
        `SELECT t.*, p.name AS product_name, p.sku AS product_sku
         FROM internal_transfers t
         JOIN products p ON t.product_id = p.id
         ${whereSql}
         ORDER BY t.created_at DESC
         LIMIT $${valIdx} OFFSET $${valIdx + 1}`,
        [...values, limit, offset]
      );

      return {
        data: dataRes.rows,
        total,
        page,
        limit,
      };
    } catch (err: any) {
      console.warn('[TransferDB] Query error, falling back to memory:', err.message);
    }
  }

  // Memory fallback
  const { memoryProducts } = await import('./product.db.js');
  let filtered = [...memoryTransfers];

  if (params.search) {
    const s = params.search.toLowerCase();
    filtered = filtered.filter((t) => {
      const prod = memoryProducts.find((p) => p.id === t.product_id);
      return (
        prod?.name.toLowerCase().includes(s) ||
        prod?.sku.toLowerCase().includes(s) ||
        t.source_location.toLowerCase().includes(s) ||
        t.destination_location.toLowerCase().includes(s)
      );
    });
  }

  const total = filtered.length;
  const paginated = filtered.slice(offset, offset + limit);

  const resolved = paginated.map((t) => {
    const prod = memoryProducts.find((p) => p.id === t.product_id);
    return {
      ...t,
      product_name: prod?.name,
      product_sku: prod?.sku,
    };
  });

  return {
    data: resolved,
    total,
    page,
    limit,
  };
};

/**
 * Find transfer by ID
 */
export const findTransferById = async (id: string): Promise<InternalTransfer | null> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    const res = await pool.query(
      `SELECT t.*, p.name AS product_name, p.sku AS product_sku
       FROM internal_transfers t
       JOIN products p ON t.product_id = p.id
       WHERE t.id = $1`,
      [id]
    );
    return res.rows[0] || null;
  }

  const transfer = memoryTransfers.find((t) => t.id === id);
  if (!transfer) return null;
  const { memoryProducts } = await import('./product.db.js');
  const prod = memoryProducts.find((p) => p.id === transfer.product_id);
  return {
    ...transfer,
    product_name: prod?.name,
    product_sku: prod?.sku,
  };
};

/**
 * Insert new transfer
 */
export const insertTransfer = async (data: Omit<InternalTransfer, 'id' | 'created_at'>): Promise<InternalTransfer> => {
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  const newTransfer: InternalTransfer = {
    id,
    source_location: data.source_location,
    destination_location: data.destination_location,
    product_id: data.product_id,
    batch: data.batch,
    quantity: data.quantity,
    status: data.status || 'Requested',
    created_at,
  };

  const pool = getPool();
  if (pool && isPgConnected()) {
    await pool.query(
      `INSERT INTO internal_transfers (id, source_location, destination_location, product_id, batch, quantity, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, newTransfer.source_location, newTransfer.destination_location, newTransfer.product_id, newTransfer.batch, newTransfer.quantity, newTransfer.status, created_at]
    );
    return newTransfer;
  }

  memoryTransfers.unshift(newTransfer);
  return newTransfer;
};

/**
 * Update transfer status
 */
export const updateTransferStatus = async (id: string, status: 'Requested' | 'Dispatched' | 'Received'): Promise<InternalTransfer | null> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    const res = await pool.query(
      `UPDATE internal_transfers SET status = $1 WHERE id = $2 RETURNING *`,
      [status, id]
    );
    return res.rows[0] || null;
  }

  const idx = memoryTransfers.findIndex((t) => t.id === id);
  if (idx !== -1) {
    memoryTransfers[idx].status = status;
    return memoryTransfers[idx];
  }
  return null;
};
