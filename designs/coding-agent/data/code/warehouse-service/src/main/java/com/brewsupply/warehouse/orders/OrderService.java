package com.brewsupply.warehouse.orders;

import com.brewsupply.warehouse.Refused;
import com.brewsupply.warehouse.pricing.PricingService;
import com.brewsupply.warehouse.stock.Stock;
import com.brewsupply.warehouse.stock.StockRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

/** Places an order for one SKU: checks it can be filled, prices it, records it and reserves the units, all or nothing. */
@Service
public class OrderService {

    public record PlacedOrder(String orderRef, String status, String sku, int quantity, BigDecimal total) {}

    private static final int MOST_UNITS = 500;

    private final StockRepository stock;
    private final PricingService pricing;
    private final OrderLedger ledger;

    public OrderService(StockRepository stock, PricingService pricing, OrderLedger ledger) {
        this.stock = stock;
        this.pricing = pricing;
        this.ledger = ledger;
    }

    @Transactional
    public PlacedOrder place(PlaceOrderRequest request) {
        if (request.quantity() < 1 || request.quantity() > MOST_UNITS) {
            throw new Refused(HttpStatus.UNPROCESSABLE_ENTITY, "INVALID_QUANTITY");
        }
        Stock row = stock.find(request.sku())
                .orElseThrow(() -> new Refused(HttpStatus.NOT_FOUND, "UNKNOWN_SKU"));
        if (row.status().equalsIgnoreCase("discontinued")) {
            throw new Refused(HttpStatus.CONFLICT, "DISCONTINUED");
        }
        if (request.quantity() > row.available()) {
            throw new Refused(HttpStatus.CONFLICT, "OUT_OF_STOCK");
        }
        PricingService.Price price = pricing.price(request.sku(), request.quantity());
        ledger.record(request, price.total());
        stock.reserve(request.sku(), request.quantity());
        return new PlacedOrder(request.orderRef(), "PLACED", request.sku(), request.quantity(), price.total());
    }
}
