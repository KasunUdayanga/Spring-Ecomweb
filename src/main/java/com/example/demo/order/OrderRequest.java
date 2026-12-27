package com.example.demo.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record OrderRequest(
		@NotBlank @Size(max = 120) String customerName,
		@NotEmpty @Size(max = 50) List<@Valid OrderItemRequest> items) {
}
