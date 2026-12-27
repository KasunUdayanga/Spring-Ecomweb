package com.example.demo.order;

import com.example.demo.product.Product;
import com.example.demo.product.ProductRepository;
import com.example.demo.web.BadRequestException;
import com.example.demo.web.NotFoundException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

	private final OrderRepository orders;
	private final ProductRepository products;

	public OrderService(OrderRepository orders, ProductRepository products) {
		this.orders = orders;
		this.products = products;
	}

	@Transactional
	public OrderResponse placeOrder(OrderRequest request) {
		List<OrderItem> items = new ArrayList<>();
		BigDecimal total = BigDecimal.ZERO;

		for (OrderItemRequest requestedItem : request.items()) {
			Product product = products.findById(requestedItem.productId())
					.orElseThrow(() -> new NotFoundException("Product", requestedItem.productId()));
			if (product.getStockQuantity() < requestedItem.quantity()) {
				throw new BadRequestException("Insufficient stock for product " + product.getId());
			}
			product.removeStock(requestedItem.quantity());
			items.add(new OrderItem(product, requestedItem.quantity(), product.getPrice()));
			total = total.add(product.getPrice().multiply(BigDecimal.valueOf(requestedItem.quantity())));
		}

		CustomerOrder order = new CustomerOrder(request.customerName(), total);
		items.forEach(order::addItem);
		return OrderResponse.from(orders.save(order));
	}

	@Transactional(readOnly = true)
	public List<OrderResponse> findAll() {
		return orders.findAll().stream().map(OrderResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public OrderResponse findById(Long id) {
		CustomerOrder order = orders.findById(id).orElseThrow(() -> new NotFoundException("Order", id));
		return OrderResponse.from(order);
	}
}
