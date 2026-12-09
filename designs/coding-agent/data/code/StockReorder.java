package com.example.warehouse;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.regex.Pattern;

/**
 * Whether a SKU needs reordering, and how many units to order.
 *
 * Reads the SKU's stock from the warehouse database and compares what is
 * available with its reorder point: the demand over the supplier's lead time,
 * plus a few days of safety stock. Orders are placed in whole cases.
 */
public final class StockReorder {

    public enum Decision { REORDER, IN_STOCK, DISCONTINUED, UNKNOWN_SKU }

    public record Advice(Decision decision, int orderUnits, int available) {}

    record Stock(String status, int onHand, int reserved, int dailyDemand, int leadTimeDays, int casePack) {}

    private static final Pattern SKU = Pattern.compile("[A-Z]{3}-\\d{5}");

    private static final String STOCK = """
            SELECT status, on_hand, reserved, daily_demand, lead_time_days, case_pack
              FROM inventory.stock
             WHERE sku = ?""";

    private StockReorder() {}

    public static Advice advise(Connection warehouse, String sku) throws SQLException {
        return advise(warehouse, sku, 3, 14);
    }

    public static Advice advise(Connection warehouse, String sku, int safetyDays, int coverDays) throws SQLException {
        if (!SKU.matcher(sku).matches()) {
            throw new IllegalArgumentException("not a SKU: " + sku);
        }
        Stock stock = read(warehouse, sku);
        if (stock == null) {
            return new Advice(Decision.UNKNOWN_SKU, 0, 0);
        }
        int available = stock.onHand() - stock.reserved();
        if (stock.status().equalsIgnoreCase("discontinued")) {
            return new Advice(Decision.DISCONTINUED, 0, available);
        }
        int reorderPoint = stock.dailyDemand() * (stock.leadTimeDays() + safetyDays);
        if (available > reorderPoint) {
            return new Advice(Decision.IN_STOCK, 0, available);
        }
        int target = reorderPoint + stock.dailyDemand() * coverDays;
        int cases = Math.ceilDiv(target - available, stock.casePack());
        return new Advice(Decision.REORDER, cases * stock.casePack(), available);
    }

    static Stock read(Connection warehouse, String sku) throws SQLException {
        try (PreparedStatement query = warehouse.prepareStatement(STOCK)) {
            query.setString(1, sku);
            try (ResultSet row = query.executeQuery()) {
                if (!row.next()) {
                    return null;
                }
                return new Stock(row.getString("status"), row.getInt("on_hand"), row.getInt("reserved"),
                        row.getInt("daily_demand"), row.getInt("lead_time_days"), row.getInt("case_pack"));
            }
        }
    }
}
