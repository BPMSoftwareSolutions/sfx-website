package com.brewsupply.warehouse.pricing;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class PriceList {

    /** A SKU's list price in cents, and its sales tax in basis points. */
    public record Listed(String sku, long unitCents, int taxBp) {}

    private final JdbcClient jdbc;

    public PriceList(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Listed> find(String sku) {
        return jdbc.sql("SELECT sku, unit_cents, tax_bp FROM price_list WHERE sku = :sku")
                .param("sku", sku)
                .query(Listed.class)
                .optional();
    }
}
