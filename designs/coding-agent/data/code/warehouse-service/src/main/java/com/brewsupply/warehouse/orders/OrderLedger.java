package com.brewsupply.warehouse.orders;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;

@Repository
public class OrderLedger {

    private final JdbcClient jdbc;

    public OrderLedger(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void record(PlaceOrderRequest request, BigDecimal total) {
        jdbc.sql("""
                INSERT INTO orders (order_ref, customer_id, sku, quantity, total)
                VALUES (:orderRef, :customerId, :sku, :quantity, :total)""")
                .param("orderRef", request.orderRef())
                .param("customerId", request.customerId())
                .param("sku", request.sku())
                .param("quantity", request.quantity())
                .param("total", total)
                .update();
    }
}
