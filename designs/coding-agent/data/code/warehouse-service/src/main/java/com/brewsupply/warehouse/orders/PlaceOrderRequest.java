package com.brewsupply.warehouse.orders;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/** An order as a customer's system sends it: its own reference, the customer, the SKU and how many units. */
public record PlaceOrderRequest(
        @NotBlank @Pattern(regexp = "[A-Z0-9-]{6,40}") String orderRef,
        @NotBlank String customerId,
        @NotBlank @Pattern(regexp = "[A-Z]{3}-\\d{5}") String sku,
        int quantity) {
}
