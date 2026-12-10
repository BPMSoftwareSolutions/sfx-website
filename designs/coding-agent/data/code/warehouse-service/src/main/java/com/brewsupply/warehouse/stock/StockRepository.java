package com.brewsupply.warehouse.stock;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class StockRepository {

    private final JdbcClient jdbc;

    public StockRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Stock> find(String sku) {
        return jdbc.sql("""
                SELECT sku, status, on_hand, reserved, daily_demand, lead_time_days, case_pack
                  FROM stock
                 WHERE sku = :sku""")
                .param("sku", sku)
                .query(Stock.class)
                .optional();
    }

    public List<Stock> findAll() {
        return jdbc.sql("""
                SELECT sku, status, on_hand, reserved, daily_demand, lead_time_days, case_pack
                  FROM stock
                 ORDER BY sku""")
                .query(Stock.class)
                .list();
    }

    public int reserve(String sku, int quantity) {
        return jdbc.sql("UPDATE stock SET reserved = reserved + :quantity WHERE sku = :sku")
                .param("sku", sku)
                .param("quantity", quantity)
                .update();
    }
}
