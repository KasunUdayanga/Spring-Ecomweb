package com.example.demo.product;

import com.example.demo.web.NotFoundException;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductService {

	private final ProductRepository products;

	public ProductService(ProductRepository products) {
		this.products = products;
	}

	@Transactional(readOnly = true)
	public List<Product> findAll() {
		return products.findAll();
	}

	@Transactional(readOnly = true)
	public Product findById(Long id) {
		return products.findById(id).orElseThrow(() -> new NotFoundException("Product", id));
	}

	public Product create(ProductRequest request) {
		return products.save(new Product(request.name(), request.description(),
				request.price(), request.stockQuantity()));
	}

	public Product update(Long id, ProductRequest request) {
		Product product = findById(id);
		product.update(request.name(), request.description(), request.price(), request.stockQuantity());
		return products.save(product);
	}

	public void delete(Long id) {
		Product product = findById(id);
		products.delete(product);
	}
}
