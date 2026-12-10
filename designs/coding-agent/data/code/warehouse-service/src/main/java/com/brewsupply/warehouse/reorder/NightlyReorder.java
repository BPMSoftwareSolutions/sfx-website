package com.brewsupply.warehouse.reorder;

import com.brewsupply.warehouse.stock.Stock;
import com.brewsupply.warehouse.stock.StockRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;

import java.util.ArrayList;
import java.util.List;

/**
 * Every night, orders whatever has fallen to its reorder point: a day's demand over the supplier's lead time and the safety days.
 * Each SKU is brought up to its reorder point and the cover days, in whole cases, all on one purchase order.
 */
@Component
public class NightlyReorder {

    public record ReorderRun(String status, List<SupplierClient.OrderLine> lines, String purchaseOrder) {}

    private static final Logger log = LoggerFactory.getLogger(NightlyReorder.class);

    private final StockRepository stock;
    private final SupplierClient supplier;
    private final int safetyDays;
    private final int coverDays;

    public NightlyReorder(StockRepository stock, SupplierClient supplier,
                          @Value("${reorder.safety-days}") int safetyDays,
                          @Value("${reorder.cover-days}") int coverDays) {
        this.stock = stock;
        this.supplier = supplier;
        this.safetyDays = safetyDays;
        this.coverDays = coverDays;
    }

    @Scheduled(cron = "${reorder.cron}", zone = "America/Chicago")
    public ReorderRun reorderNightly() {
        List<SupplierClient.OrderLine> lines = new ArrayList<>();
        for (Stock row : stock.findAll()) {
            if (row.status().equalsIgnoreCase("discontinued")) {
                continue;
            }
            int reorderPoint = row.dailyDemand() * (row.leadTimeDays() + safetyDays);
            if (row.available() > reorderPoint) {
                continue;
            }
            int target = reorderPoint + row.dailyDemand() * coverDays;
            int cases = Math.ceilDiv(target - row.available(), row.casePack());
            lines.add(new SupplierClient.OrderLine(row.sku(), cases * row.casePack()));
        }
        if (lines.isEmpty()) {
            return new ReorderRun("NOTHING_TO_ORDER", lines, null);
        }
        try {
            String number = supplier.order(lines);
            log.info("Ordered {} lines on {}", lines.size(), number);
            return new ReorderRun("ORDERED", lines, number);
        } catch (RestClientException e) {
            log.warn("Roastline Supply didn't take the order: {}", e.getMessage());
            return new ReorderRun("SUPPLIER_UNAVAILABLE", lines, null);
        }
    }
}
