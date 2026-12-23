import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;

/** The orders database under the Java kernel: JDBC over sqlite-jdbc, one connection per run, answering the records its circuit declares. */
public final class OrdersDb implements AutoCloseable {
    private final Connection db;

    public OrdersDb(String path) throws SQLException {
        db = DriverManager.getConnection("jdbc:sqlite:" + path);
    }

    public PlaceOrder.Item findItem(String sku) throws SQLException {
        try (var find = db.prepareStatement("SELECT name, price_cents, stock, per_order_limit FROM items WHERE sku = ?")) {
            find.setString(1, sku);
            try (var row = find.executeQuery()) {
                if (!row.next()) return new PlaceOrder.Item(false, null, null, null, null);
                return new PlaceOrder.Item(true, row.getString("name"), row.getLong("price_cents"), row.getLong("stock"), nullable(row, "per_order_limit"));
            }
        }
    }

    public PlaceOrder.PlacedOrder placeOrder(String sku, long quantity, long totalCents) throws SQLException {
        db.setAutoCommit(false);
        try (var take = db.prepareStatement("UPDATE items SET stock = stock - ? WHERE sku = ? AND stock >= ?");
             var insert = db.prepareStatement("INSERT INTO orders (sku, quantity, total_cents) VALUES (?, ?, ?) RETURNING id")) {
            take.setLong(1, quantity);
            take.setString(2, sku);
            take.setLong(3, quantity);
            if (take.executeUpdate() != 1) throw new SQLException("STOCK_CHANGED");
            insert.setString(1, sku);
            insert.setLong(2, quantity);
            insert.setLong(3, totalCents);
            long id;
            try (var placed = insert.executeQuery()) {
                placed.next();
                id = placed.getLong("id");
            }
            db.commit();
            return new PlaceOrder.PlacedOrder(id, totalCents);
        } catch (SQLException error) {
            db.rollback();
            throw error;
        } finally {
            db.setAutoCommit(true);
        }
    }

    private static Long nullable(ResultSet row, String column) throws SQLException {
        long value = row.getLong(column);
        return row.wasNull() ? null : value;
    }

    @Override
    public void close() throws SQLException {
        db.close();
    }
}
