package com.example.demo.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(
		Long id,
		String customerName,
		BigDecimal totalAmount,
		Instant createdAt,
		List<Item> items) {

	public record Item(Long productId, String productName, int quantity, BigDecimal unitPrice) {
	}

	public static OrderResponse from(CustomerOrder order) {
		List<Item> items = order.getItems().stream()
				.map(item -> new Item(item.getProduct().getId(), item.getProduct().getName(),
						item.getQuantity(), item.getUnitPrice()))
				.toList();
		return new OrderResponse(order.getId(), order.getCustomerName(), order.getTotalAmount(),
				order.getCreatedAt(), items);
	}
}
