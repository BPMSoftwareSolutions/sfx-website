package com.brewsupply.warehouse.reorder;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;

/** Roastline Supply's purchase-order API: one order for every line, answered with its purchase order number. */
@Component
public class SupplierClient {

    public record OrderLine(String sku, int units) {}

    record PurchaseOrderRequest(String account, List<OrderLine> lines) {}

    record PurchaseOrder(String number, String status) {}

    private static final String ACCOUNT = "BREW-0042";

    private final RestClient http;

    public SupplierClient(RestClient.Builder builder,
                          @Value("${supplier.base-url}") String baseUrl,
                          @Value("${supplier.api-key}") String apiKey) {
        this.http = builder.baseUrl(baseUrl).defaultHeader("X-Api-Key", apiKey).build();
    }

    public String order(List<OrderLine> lines) {
        PurchaseOrder po = http.post()
                .uri("/purchase-orders")
                .contentType(MediaType.APPLICATION_JSON)
                .body(new PurchaseOrderRequest(ACCOUNT, lines))
                .retrieve()
                .body(PurchaseOrder.class);
        return po.number();
    }
}
