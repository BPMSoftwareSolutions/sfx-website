package com.brewsupply.warehouse.orders;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Sql(statements = {
        "DELETE FROM orders", "DELETE FROM stock", "DELETE FROM price_list",
        "INSERT INTO stock VALUES ('CAF-10442', 'ACTIVE', 130, 40, 12, 7, 24)",
        "INSERT INTO price_list VALUES ('CAF-10442', 1849, 825)"
})
class OrderControllerTest {

    @Autowired
    private MockMvc http;

    @Test
    void placesAnOrderForWhatIsAvailable() throws Exception {
        http.perform(post("/orders").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderRef\":\"RITUAL-77812\",\"customerId\":\"cafe-ritual\",\"sku\":\"CAF-10442\",\"quantity\":50}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.total").value(950.74));
    }

    @Test
    void refusesMoreThanIsAvailable() throws Exception {
        http.perform(post("/orders").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderRef\":\"RITUAL-77813\",\"customerId\":\"cafe-ritual\",\"sku\":\"CAF-10442\",\"quantity\":120}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OUT_OF_STOCK"));
    }
}
