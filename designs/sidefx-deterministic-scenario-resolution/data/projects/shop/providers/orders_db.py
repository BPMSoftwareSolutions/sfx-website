"""The orders database under the Python kernel: sqlite3, one connection per run."""
import sqlite3

from place_order import Item, PlacedOrder


class OrdersDb:
    def __init__(self, path):
        self.db = sqlite3.connect(path, isolation_level=None)

    def find_item(self, sku):
        row = self.db.execute(
            "SELECT name, price_cents, stock, per_order_limit FROM items WHERE sku = ?", (sku,)
        ).fetchone()
        if row is None:
            return Item(False, None, None, None, None)
        return Item(True, *row)

    def place_order(self, sku, quantity, total_cents):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            taken = self.db.execute(
                "UPDATE items SET stock = stock - ? WHERE sku = ? AND stock >= ?", (quantity, sku, quantity)
            )
            if taken.rowcount != 1:
                raise RuntimeError("STOCK_CHANGED")
            [(order_id,)] = self.db.execute(
                "INSERT INTO orders (sku, quantity, total_cents) VALUES (?, ?, ?) RETURNING id",
                (sku, quantity, total_cents),
            ).fetchall()
            self.db.execute("COMMIT")
        except Exception:
            self.db.execute("ROLLBACK")
            raise
        return PlacedOrder(order_id, total_cents)

    def close(self):
        self.db.close()
