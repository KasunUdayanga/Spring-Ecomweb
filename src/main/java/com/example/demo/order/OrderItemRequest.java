package com.example.demo.order;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Max;

public record OrderItemRequest(
		@NotNull @Positive Long productId,
		@Positive @Max(1_000) int quantity) {
}
