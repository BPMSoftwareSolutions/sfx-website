package com.brewsupply.warehouse.pricing;

import com.brewsupply.warehouse.Refused;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * What a quantity of a SKU costs: its list price for the quantity, less a volume discount (5% from 50 units, 10% from 200),
 * plus sales tax on what's left. Discount and tax are each rounded to the cent, a half cent to the even cent.
 */
@Service
public class PricingService {

    public record Price(String sku, int quantity, BigDecimal unitPrice, BigDecimal subtotal, BigDecimal discount, BigDecimal tax, BigDecimal total) {}

    private static final BigDecimal FIVE_PERCENT = new BigDecimal("0.05");
    private static final BigDecimal TEN_PERCENT = new BigDecimal("0.10");

    private final PriceList prices;

    public PricingService(PriceList prices) {
        this.prices = prices;
    }

    public Price price(String sku, int quantity) {
        if (quantity < 1) {
            throw new Refused(HttpStatus.UNPROCESSABLE_ENTITY, "INVALID_QUANTITY");
        }
        PriceList.Listed listed = prices.find(sku)
                .orElseThrow(() -> new Refused(HttpStatus.NOT_FOUND, "UNPRICED"));
        BigDecimal unit = BigDecimal.valueOf(listed.unitCents(), 2);
        BigDecimal subtotal = unit.multiply(BigDecimal.valueOf(quantity));
        BigDecimal discount = subtotal.multiply(volumeDiscount(quantity)).setScale(2, RoundingMode.HALF_EVEN);
        BigDecimal taxable = subtotal.subtract(discount);
        BigDecimal tax = taxable.multiply(BigDecimal.valueOf(listed.taxBp(), 4)).setScale(2, RoundingMode.HALF_EVEN);
        return new Price(sku, quantity, unit, subtotal, discount, tax, taxable.add(tax));
    }

    static BigDecimal volumeDiscount(int quantity) {
        if (quantity >= 200) {
            return TEN_PERCENT;
        }
        if (quantity >= 50) {
            return FIVE_PERCENT;
        }
        return BigDecimal.ZERO;
    }
}
