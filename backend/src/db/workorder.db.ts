import crypto from 'crypto';
import { getPool, isPgConnected } from './index.js';

export interface WorkOrder {
  id: string;
  location: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  required_quantity: number;
  assigned_user_id: string;
  assigned_user_name?: string;
  status: 'Assigned' | 'In Progress' | 'Completed';
  created_at: string;
}

export const memoryWorkOrders: WorkOrder[] = [];

/**
 * Initialize work orders table
 */
export const initWorkOrderTables = async (): Promise<void> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    try {
      const client = await pool.connect();
      await client.query(`
        CREATE TABLE IF NOT EXISTS work_orders (
          id VARCHAR(36) PRIMARY KEY,
          location VARCHAR(100) NOT NULL,
          product_id VARCHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          required_quantity INTEGER NOT NULL CHECK (required_quantity > 0),
          assigned_user_id VARCHAR(36) NOT NULL REFERENCES users(id),
          status VARCHAR(20) NOT NULL DEFAULT 'Assigned' CHECK (status IN ('Assigned','In Progress','Completed')),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_work_orders_product ON work_orders(product_id);
      `);
      client.release();
    } catch (err: any) {
      console.warn('[WorkOrderDB] Error initializing work orders table:', err.message);
    }
  }
};

/**
 * Find work orders with pagination and search
 */
export const findWorkOrders = async (params: {
  page: number;
  limit: number;
  search?: string;
}): Promise<{ data: WorkOrder[]; total: number; page: number; limit: number }> => {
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
        whereClauses.push(`(p.name ILIKE $${valIdx} OR p.sku ILIKE $${valIdx} OR w.location ILIKE $${valIdx})`);
        values.push(`%${params.search}%`);
        valIdx++;
      }

      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM work_orders w JOIN products p ON w.product_id = p.id ${whereSql}`,
        values
      );
      const total = countRes.rows[0]?.total || 0;

      const dataRes = await pool.query(
        `SELECT w.*, p.name AS product_name, p.sku AS product_sku, u.name AS assigned_user_name
         FROM work_orders w
         JOIN products p ON w.product_id = p.id
         LEFT JOIN users u ON w.assigned_user_id = u.id
         ${whereSql}
         ORDER BY w.created_at DESC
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
      console.warn('[WorkOrderDB] Query error, falling back to memory:', err.message);
    }
  }

  // Memory fallback
  const { memoryProducts } = await import('./product.db.js');
  const { findUserById } = await import('./index.js');
  let filtered = [...memoryWorkOrders];

  if (params.search) {
    const s = params.search.toLowerCase();
    filtered = filtered.filter((w) => {
      const prod = memoryProducts.find((p) => p.id === w.product_id);
      return (
        prod?.name.toLowerCase().includes(s) ||
        prod?.sku.toLowerCase().includes(s) ||
        w.location.toLowerCase().includes(s)
      );
    });
  }

  const total = filtered.length;
  const paginated = filtered.slice(offset, offset + limit);

  const resolved = await Promise.all(
    paginated.map(async (w) => {
      const prod = memoryProducts.find((p) => p.id === w.product_id);
      const user = await findUserById(w.assigned_user_id);
      return {
        ...w,
        product_name: prod?.name,
        product_sku: prod?.sku,
        assigned_user_name: user?.name || 'Unknown User',
      };
    })
  );

  return {
    data: resolved,
    total,
    page,
    limit,
  };
};

/**
 * Insert new work order
 */
export const insertWorkOrder = async (data: Omit<WorkOrder, 'id' | 'created_at'>): Promise<WorkOrder> => {
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  const newOrder: WorkOrder = {
    id,
    location: data.location,
    product_id: data.product_id,
    required_quantity: data.required_quantity,
    assigned_user_id: data.assigned_user_id,
    status: data.status || 'Assigned',
    created_at,
  };

  const pool = getPool();
  if (pool && isPgConnected()) {
    await pool.query(
      `INSERT INTO work_orders (id, location, product_id, required_quantity, assigned_user_id, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, newOrder.location, newOrder.product_id, newOrder.required_quantity, newOrder.assigned_user_id, newOrder.status, created_at]
    );
    return newOrder;
  }

  memoryWorkOrders.unshift(newOrder);
  return newOrder;
};

/**
 * Update work order status
 */
export const updateWorkOrderStatus = async (
  id: string,
  status: 'Assigned' | 'In Progress' | 'Completed'
): Promise<WorkOrder | null> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    const res = await pool.query(
      `UPDATE work_orders SET status = $1 WHERE id = $2 RETURNING *`,
      [status, id]
    );
    return res.rows[0] || null;
  }

  const idx = memoryWorkOrders.findIndex((w) => w.id === id);
  if (idx !== -1) {
    memoryWorkOrders[idx].status = status;
    return memoryWorkOrders[idx];
  }
  return null;
};
