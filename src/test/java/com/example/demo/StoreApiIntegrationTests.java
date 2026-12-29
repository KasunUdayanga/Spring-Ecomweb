package com.example.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.demo.order.OrderRepository;
import com.example.demo.product.Product;
import com.example.demo.product.ProductRepository;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class StoreApiIntegrationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private ProductRepository products;

	@Autowired
	private OrderRepository orders;

	@BeforeEach
	void clearDatabase() {
		orders.deleteAll();
		products.deleteAll();
	}

	@Test
	void checkoutCreatesOrderAndDecreasesProductStock() throws Exception {
		MvcResult productResult = mockMvc.perform(post("/api/products")
						.contentType(MediaType.APPLICATION_JSON)
						.with(SecurityMockMvcRequestPostProcessors.httpBasic("test-admin", "test-admin-password"))
						.content("""
								{"name":"Notebook","description":"Lined","price":4.99,"stockQuantity":5}
								"""))
				.andExpect(status().isCreated())
				.andReturn();
		long productId = objectMapper.readTree(productResult.getResponse().getContentAsString())
				.get("id").asLong();

		mockMvc.perform(post("/api/orders")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"customerName":"Alex","items":[{"productId":%d,"quantity":2}]}
								""".formatted(productId)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.totalAmount").value(9.98))
				.andExpect(jsonPath("$.items[0].quantity").value(2));

		assertThat(products.findById(productId).orElseThrow().getStockQuantity()).isEqualTo(3);
		assertThat(orders.count()).isEqualTo(1);
	}

	@Test
	void publicStoreRoutesStayPublicAndAdminRoutesRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/products"))
				.andExpect(status().isOk());

		mockMvc.perform(post("/api/products")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"name":"Notebook","description":"Lined","price":4.99,"stockQuantity":5}
								"""))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error").value("Administrator authentication required"));

		mockMvc.perform(get("/api/orders"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void onlyAuthenticatedAdministratorsCanUpdateOrDeleteProducts() throws Exception {
		Product product = products.save(new Product("Notebook", "Lined", new BigDecimal("4.99"), 5));

		mockMvc.perform(put("/api/products/{id}", product.getId())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"name":"Updated Notebook","description":"Lined","price":5.99,"stockQuantity":8}
								"""))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(put("/api/products/{id}", product.getId())
						.with(SecurityMockMvcRequestPostProcessors.httpBasic("test-admin", "test-admin-password"))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"name":"Updated Notebook","description":"Lined","price":5.99,"stockQuantity":8}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Updated Notebook"));

		mockMvc.perform(delete("/api/products/{id}", product.getId()))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(delete("/api/products/{id}", product.getId())
						.with(SecurityMockMvcRequestPostProcessors.httpBasic("test-admin", "test-admin-password")))
				.andExpect(status().isNoContent());
	}

	@Test
	void productUsedByAnOrderCannotBeDeleted() throws Exception {
		Product product = products.save(new Product("Notebook", "Lined", new BigDecimal("4.99"), 5));
		mockMvc.perform(post("/api/orders")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"customerName":"Alex","items":[{"productId":%d,"quantity":1}]}
								""".formatted(product.getId())))
				.andExpect(status().isCreated());

		mockMvc.perform(delete("/api/products/{id}", product.getId())
						.with(SecurityMockMvcRequestPostProcessors.httpBasic("test-admin", "test-admin-password")))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.error").value(
						"This record cannot be removed because it is used by existing data"));
	}

	@Test
	void checkoutWithInsufficientStockDoesNotCreateOrderOrChangeStock() throws Exception {
		Product availableProduct = products.save(new Product("Notebook", "Lined", new BigDecimal("4.99"), 5));
		Product unavailableProduct = products.save(new Product("Pen", "Blue ink", new BigDecimal("1.50"), 1));

		mockMvc.perform(post("/api/orders")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"customerName":"Alex","items":[{"productId":%d,"quantity":2},{"productId":%d,"quantity":2}]}
								""".formatted(availableProduct.getId(), unavailableProduct.getId())))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("Insufficient stock for product " + unavailableProduct.getId()));

		assertThat(products.findById(availableProduct.getId()).orElseThrow().getStockQuantity()).isEqualTo(5);
		assertThat(products.findById(unavailableProduct.getId()).orElseThrow().getStockQuantity()).isEqualTo(1);
		assertThat(orders.count()).isZero();
	}
}
