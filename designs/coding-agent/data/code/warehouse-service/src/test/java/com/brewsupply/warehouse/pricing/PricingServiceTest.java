package com.brewsupply.warehouse.pricing;

import com.brewsupply.warehouse.Refused;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PricingServiceTest {

    private final PricingService pricing = new PricingService(new PriceList(null) {
        @Override
        public Optional<Listed> find(String sku) {
            return sku.equals("CAF-10442") ? Optional.of(new Listed(sku, 1849, 825)) : Optional.empty();
        }
    });

    @Test
    void takesFivePercentOffFromFiftyUnitsAndRoundsAHalfCentToEven() {
        PricingService.Price price = pricing.price("CAF-10442", 50);
        assertThat(price.discount()).isEqualByComparingTo(new BigDecimal("46.22"));
        assertThat(price.total()).isEqualByComparingTo(new BigDecimal("950.74"));
    }

    @Test
    void refusesASkuWithNoListPrice() {
        assertThatThrownBy(() -> pricing.price("CUP-30012", 10)).isInstanceOf(Refused.class).hasMessage("UNPRICED");
    }
}
