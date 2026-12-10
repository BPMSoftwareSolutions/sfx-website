package com.brewsupply.warehouse.pricing;

import jakarta.validation.constraints.Pattern;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

/** A quote for a quantity of one SKU, priced as an order of it would be. */
@RestController
public class QuoteController {

    public record Quote(String status, String sku, int quantity, BigDecimal unitPrice, BigDecimal discount, BigDecimal tax, BigDecimal total) {}

    private final PricingService pricing;

    public QuoteController(PricingService pricing) {
        this.pricing = pricing;
    }

    @GetMapping("/quotes")
    public Quote quote(@RequestParam @Pattern(regexp = "[A-Z]{3}-\\d{5}") String sku, @RequestParam int quantity) {
        PricingService.Price price = pricing.price(sku, quantity);
        return new Quote("QUOTED", sku, quantity, price.unitPrice(), price.discount(), price.tax(), price.total());
    }
}
