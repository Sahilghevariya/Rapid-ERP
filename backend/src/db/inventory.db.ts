import crypto from 'crypto';
import { getPool, isPgConnected } from './index.js';

export interface InventoryItem {
  id: string;
  product_id: string;
  product_name?: string;
  product_sku?: string;
  product_category?: string | null;
  product_unit_price?: number;
  location: string;
  batch: string;
  physical_quantity: number;
  reserved_quantity: number;
  available_quantity?: number;
  created_at: string;
  updated_at: string;
}

// Fallback in-memory data store for inventory
export const memoryInventory: InventoryItem[] = [];

/**
 * Initialize inventory tables and migrate existing product stock data
 */
export const initInventoryTables = async (): Promise<void> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    try {
      const client = await pool.connect();
      // Ensure inventory table exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS inventory (
          id VARCHAR(36) PRIMARY KEY,
          product_id VARCHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
          location VARCHAR(100) NOT NULL,
          batch VARCHAR(100) NOT NULL,
          physical_quantity INTEGER NOT NULL DEFAULT 0 CHECK (physical_quantity >= 0),
          reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT chk_physical_reserved CHECK (physical_quantity >= reserved_quantity)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_prod_loc_batch ON inventory(product_id, location, batch);
      `);
      client.release();

      // Perform migration from products table if inventory is empty
      const invCheck = await pool.query('SELECT COUNT(*)::int AS count FROM inventory');
      if (invCheck.rows[0]?.count === 0) {
        console.log('[DB Migration] Migrating existing products stock data to inventory...');
        const productsRes = await pool.query('SELECT id, location, current_stock FROM products');
        for (const prod of productsRes.rows) {
          const loc = prod.location || 'Main Warehouse';
          const stock = prod.current_stock || 0;
          await pool.query(
            `INSERT INTO inventory (id, product_id, location, batch, physical_quantity, reserved_quantity)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (product_id, location, batch) DO NOTHING`,
            [crypto.randomUUID(), prod.id, loc, 'B001', stock, 0]
          );
        }
        console.log('[DB Migration] Product stock migration completed successfully.');
      }
    } catch (err: any) {
      console.warn('[InventoryDB] Error initializing/migrating inventory tables:', err.message);
    }
  }

  // Populate memory fallback if empty
  if (memoryInventory.length === 0) {
    const { memoryProducts } = await import('./product.db.js');
    for (const prod of memoryProducts) {
      memoryInventory.push({
        id: crypto.randomUUID(),
        product_id: prod.id,
        location: prod.location || 'Main Warehouse',
        batch: 'B001',
        physical_quantity: prod.current_stock || 0,
        reserved_quantity: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }
  }
};

/**
 * Find all inventory records with pagination, search, and location filters
 */
export const findInventory = async (params: {
  page: number;
  limit: number;
  search?: string;
  location?: string;
}): Promise<{ data: InventoryItem[]; total: number; page: number; limit: number }> => {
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
        whereClauses.push(`(p.name ILIKE $${valIdx} OR p.sku ILIKE $${valIdx} OR i.location ILIKE $${valIdx} OR i.batch ILIKE $${valIdx})`);
        values.push(`%${params.search}%`);
        valIdx++;
      }

      if (params.location) {
        whereClauses.push(`i.location = $${valIdx}`);
        values.push(params.location);
        valIdx++;
      }

      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM inventory i JOIN products p ON i.product_id = p.id ${whereSql}`,
        values
      );
      const total = countRes.rows[0]?.total || 0;

      const dataRes = await pool.query(
        `SELECT i.*, p.name AS product_name, p.sku AS product_sku, p.category AS product_category, p.unit_price AS product_unit_price,
                (i.physical_quantity - i.reserved_quantity) AS available_quantity
         FROM inventory i
         JOIN products p ON i.product_id = p.id
         ${whereSql}
         ORDER BY p.name ASC, i.location ASC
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
      console.warn('[InventoryDB] Query error, falling back to memory:', err.message);
    }
  }

  // Memory fallback logic
  const { memoryProducts } = await import('./product.db.js');
  let filtered = memoryInventory.map((item) => {
    const prod = memoryProducts.find((p) => p.id === item.product_id);
    return {
      ...item,
      product_name: prod?.name,
      product_sku: prod?.sku,
      product_category: prod?.category,
      product_unit_price: prod?.unit_price,
      available_quantity: item.physical_quantity - item.reserved_quantity,
    };
  });

  if (params.location) {
    filtered = filtered.filter((i) => i.location === params.location);
  }

  if (params.search) {
    const s = params.search.toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.product_name?.toLowerCase().includes(s) ||
        i.product_sku?.toLowerCase().includes(s) ||
        i.location.toLowerCase().includes(s) ||
        i.batch.toLowerCase().includes(s)
    );
  }

  const total = filtered.length;
  const paginated = filtered.slice(offset, offset + limit);

  return {
    data: paginated,
    total,
    page,
    limit,
  };
};

/**
 * Fetch inventory item by ID
 */
export const findInventoryById = async (id: string): Promise<InventoryItem | null> => {
  const pool = getPool();
  if (pool && isPgConnected()) {
    const res = await pool.query(
      `SELECT i.*, p.name AS product_name, p.sku AS product_sku,
              (i.physical_quantity - i.reserved_quantity) AS available_quantity
       FROM inventory i
       JOIN products p ON i.product_id = p.id
       WHERE i.id = $1`,
      [id]
    );
    return res.rows[0] || null;
  }

  const item = memoryInventory.find((i) => i.id === id);
  if (!item) return null;
  const { memoryProducts } = await import('./product.db.js');
  const prod = memoryProducts.find((p) => p.id === item.product_id);
  return {
    ...item,
    product_name: prod?.name,
    product_sku: prod?.sku,
    available_quantity: item.physical_quantity - item.reserved_quantity,
  };
};
