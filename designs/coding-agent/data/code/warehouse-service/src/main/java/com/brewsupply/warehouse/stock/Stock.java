package com.brewsupply.warehouse.stock;

/** One SKU's stock row, as the warehouse database keeps it. */
public record Stock(String sku, String status, int onHand, int reserved, int dailyDemand, int leadTimeDays, int casePack) {

    public int available() {
        return onHand - reserved;
    }
}
