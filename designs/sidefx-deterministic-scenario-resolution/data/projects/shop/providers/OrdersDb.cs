using Microsoft.Data.Sqlite;

/// <summary>The orders database under the C# kernel: Microsoft.Data.Sqlite, one connection per run.</summary>
public sealed class OrdersDb : IDisposable
{
    private readonly SqliteConnection db;

    public OrdersDb(string path)
    {
        db = new SqliteConnection($"Data Source={path};Pooling=False");
        db.Open();
    }

    public Item FindItem(string sku)
    {
        using var find = db.CreateCommand();
        find.CommandText = "SELECT name, price_cents, stock, per_order_limit FROM items WHERE sku = $sku";
        find.Parameters.AddWithValue("$sku", sku);
        using var row = find.ExecuteReader();
        if (!row.Read()) return new Item(false, null, null, null, null);
        return new Item(true, row.GetString(0), row.GetInt64(1), row.GetInt64(2), row.IsDBNull(3) ? null : row.GetInt64(3));
    }

    public PlacedOrder PlaceOrder(string sku, long quantity, long totalCents)
    {
        using var transaction = db.BeginTransaction();
        using var take = db.CreateCommand();
        take.Transaction = transaction;
        take.CommandText = "UPDATE items SET stock = stock - $quantity WHERE sku = $sku AND stock >= $quantity";
        take.Parameters.AddWithValue("$quantity", quantity);
        take.Parameters.AddWithValue("$sku", sku);
        if (take.ExecuteNonQuery() != 1) throw new InvalidOperationException("STOCK_CHANGED");
        using var insert = db.CreateCommand();
        insert.Transaction = transaction;
        insert.CommandText = "INSERT INTO orders (sku, quantity, total_cents) VALUES ($sku, $quantity, $total) RETURNING id";
        insert.Parameters.AddWithValue("$sku", sku);
        insert.Parameters.AddWithValue("$quantity", quantity);
        insert.Parameters.AddWithValue("$total", totalCents);
        var id = (long)insert.ExecuteScalar()!;
        transaction.Commit();
        return new PlacedOrder(id, totalCents);
    }

    public void Dispose() => db.Dispose();
}
