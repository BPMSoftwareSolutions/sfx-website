-- The shop's database. Every fixture starts from a fresh copy of it.
CREATE TABLE items (
  sku             TEXT    PRIMARY KEY,
  name            TEXT    NOT NULL,
  price_cents     INTEGER NOT NULL,
  stock           INTEGER NOT NULL,
  per_order_limit INTEGER            -- NULL: no limit per order
);

CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  sku         TEXT    NOT NULL REFERENCES items (sku),
  quantity    INTEGER NOT NULL,
  total_cents INTEGER NOT NULL
);

INSERT INTO items (sku, name, price_cents, stock, per_order_limit) VALUES
  ('MUG-01', 'Mug',     1250,  40, NULL),
  ('TEE-02', 'T-shirt', 2400,   2, NULL),
  ('PEN-03', 'Pen',      199, 500,   10);
