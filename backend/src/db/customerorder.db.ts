import crypto from 'crypto';
import { getPool, isPgConnected } from './index.js';

export interface CustomerOrder {
  id: string;
  customer_id: string;
  customer_name?: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  location: string;
  batch: string;
  quantity: number;
  status: 'Reserved' | 'Completed';
  created_by: string;
  created_by_name?: string;
  created_at: string;
}

export const memoryCustomerOrders: CustomerOrder[] = [];

/**
 * Initialize customer orders table
 */
export const initCustomerOrderTables = async (): Promise<void> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    try {
      const client = await pool.connect();
      await client.query(`
        CREATE TABLE IF NOT EXISTS customer_orders (
          id VARCHAR(36) PRIMARY KEY,
          customer_id VARCHAR(36) NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          product_id VARCHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          location VARCHAR(100) NOT NULL,
          batch VARCHAR(100) NOT NULL,
          quantity INTEGER NOT NULL CHECK (quantity > 0),
          status VARCHAR(20) NOT NULL DEFAULT 'Reserved' CHECK (status IN ('Reserved','Completed')),
          created_by VARCHAR(36) NOT NULL REFERENCES users(id),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_cust_orders_product ON customer_orders(product_id);
      `);
      client.release();
    } catch (err: any) {
      console.warn('[CustomerOrderDB] Error initializing customer orders table:', err.message);
    }
  }
};

/**
 * Find customer orders with pagination
 */
export const findCustomerOrders = async (params: {
  page: number;
  limit: number;
  search?: string;
}): Promise<{ data: CustomerOrder[]; total: number; page: number; limit: number }> => {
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
        whereClauses.push(`(p.name ILIKE $${valIdx} OR p.sku ILIKE $${valIdx} OR c.name ILIKE $${valIdx} OR co.location ILIKE $${valIdx})`);
        values.push(`%${params.search}%`);
        valIdx++;
      }

      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM customer_orders co JOIN products p ON co.product_id = p.id JOIN customers c ON co.customer_id = c.id ${whereSql}`,
        values
      );
      const total = countRes.rows[0]?.total || 0;

      const dataRes = await pool.query(
        `SELECT co.*, p.name AS product_name, p.sku AS product_sku, c.name AS customer_name, u.name AS created_by_name
         FROM customer_orders co
         JOIN products p ON co.product_id = p.id
         JOIN customers c ON co.customer_id = c.id
         LEFT JOIN users u ON co.created_by = u.id
         ${whereSql}
         ORDER BY co.created_at DESC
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
      console.warn('[CustomerOrderDB] Query error, falling back to memory:', err.message);
    }
  }

  // Memory fallback
  const { memoryProducts } = await import('./product.db.js') as any;
  const { memoryCustomers } = await import('./customer.db.js') as any;
  const { findUserById } = await import('./index.js') as any;
  let filtered = [...memoryCustomerOrders];

  if (params.search) {
    const s = params.search.toLowerCase();
    filtered = filtered.filter((co) => {
      const prod = memoryProducts.find((p: any) => p.id === co.product_id);
      const cust = memoryCustomers.find((c: any) => c.id === co.customer_id);
      return (
        prod?.name.toLowerCase().includes(s) ||
        prod?.sku.toLowerCase().includes(s) ||
        cust?.name.toLowerCase().includes(s) ||
        co.location.toLowerCase().includes(s)
      );
    });
  }

  const total = filtered.length;
  const paginated = filtered.slice(offset, offset + limit);

  const resolved = await Promise.all(
    paginated.map(async (co) => {
      const prod = memoryProducts.find((p: any) => p.id === co.product_id);
      const cust = memoryCustomers.find((c: any) => c.id === co.customer_id);
      const user = await findUserById(co.created_by);
      return {
        ...co,
        product_name: prod?.name,
        product_sku: prod?.sku,
        customer_name: cust?.name || 'Unknown Customer',
        created_by_name: user?.name || 'System User',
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
 * Insert new customer order
 */
export const insertCustomerOrder = async (data: Omit<CustomerOrder, 'id' | 'created_at'>): Promise<CustomerOrder> => {
  const id = crypto.randomUUID();
  const created_at = new Date().toISOString();
  const newOrder: CustomerOrder = {
    id,
    customer_id: data.customer_id,
    product_id: data.product_id,
    location: data.location,
    batch: data.batch,
    quantity: data.quantity,
    status: data.status || 'Reserved',
    created_by: data.created_by,
    created_at,
  };

  const pool = getPool();
  if (pool && isPgConnected()) {
    await pool.query(
      `INSERT INTO customer_orders (id, customer_id, product_id, location, batch, quantity, status, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, newOrder.customer_id, newOrder.product_id, newOrder.location, newOrder.batch, newOrder.quantity, newOrder.status, newOrder.created_by, created_at]
    );
    return newOrder;
  }

  memoryCustomerOrders.unshift(newOrder);
  return newOrder;
};
