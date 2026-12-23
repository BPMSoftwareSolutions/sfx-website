// The orders database under the Node kernel: node:sqlite, one connection per run.
import { DatabaseSync } from 'node:sqlite';

export class OrdersDb {
  constructor(path) {
    this.db = new DatabaseSync(path);
  }

  findItem(sku) {
    const row = this.db.prepare('SELECT name, price_cents, stock, per_order_limit FROM items WHERE sku = ?').get(sku);
    if (!row) return { found: false, name: null, priceCents: null, stock: null, limit: null };
    return { found: true, name: row.name, priceCents: row.price_cents, stock: row.stock, limit: row.per_order_limit };
  }

  placeOrder(sku, quantity, totalCents) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const taken = this.db.prepare('UPDATE items SET stock = stock - ? WHERE sku = ? AND stock >= ?').run(quantity, sku, quantity);
      if (taken.changes !== 1) throw new Error('STOCK_CHANGED');
      const { id } = this.db.prepare('INSERT INTO orders (sku, quantity, total_cents) VALUES (?, ?, ?) RETURNING id').get(sku, quantity, totalCents);
      this.db.exec('COMMIT');
      return { id, totalCents };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  close() {
    this.db.close();
  }
}
