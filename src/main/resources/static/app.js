const productGrid = document.querySelector("#product-grid");
const productTemplate = document.querySelector("#product-template");
const productCount = document.querySelector("#product-count");
const notice = document.querySelector("#notice");
const cartContent = document.querySelector("#cart-content");
const cartCount = document.querySelector("#cart-count");
const cartHeadingCount = document.querySelector("#cart-heading-count");
const checkoutButton = document.querySelector("#checkout-button");
const checkoutForm = document.querySelector("#checkout-form");
const productDialog = document.querySelector("#product-dialog");
const productForm = document.querySelector("#product-form");
const productFormError = document.querySelector("#product-form-error");

const cart = new Map();
let products = [];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

async function api(path, options = {}) {
	const response = await fetch(path, {
		...options,
		headers: {
			...(options.body ? { "Content-Type": "application/json" } : {}),
			...options.headers
		}
	});

	if (!response.ok) {
		let message = `Request failed (${response.status})`;
		try {
			const body = await response.json();
			if (body.error) message = body.error;
		} catch {
			// Keep the HTTP status message when the server does not return JSON.
		}
		throw new Error(message);
	}

	if (response.status === 204) return null;
	return response.json();
}

function showNotice(message, isError = false) {
	notice.textContent = message;
	notice.classList.toggle("error", isError);
	notice.hidden = false;
}

function hideNotice() {
	notice.hidden = true;
	notice.textContent = "";
	notice.classList.remove("error");
}

function renderProducts() {
	productGrid.replaceChildren();
	productCount.textContent = `${products.length} ${products.length === 1 ? "considered good" : "considered goods"}`;

	if (products.length === 0) {
		const empty = document.createElement("div");
		empty.className = "empty-state";
		const heading = document.createElement("div");
		heading.textContent = "The shelves are waiting.";
		const instruction = document.createElement("p");
		instruction.textContent = "Add your first product to start the collection.";
		empty.append(heading, instruction);
		productGrid.append(empty);
		return;
	}

	products.forEach((product, index) => {
		const card = productTemplate.content.firstElementChild.cloneNode(true);
		const stockLabel = card.querySelector(".stock-label");
		card.querySelector(".product-index").textContent = `NO. ${String(index + 1).padStart(2, "0")}`;
		stockLabel.textContent = product.stockQuantity > 0 ? `${product.stockQuantity} in stock` : "Sold out";
		stockLabel.classList.toggle("sold-out", product.stockQuantity === 0);
		card.querySelector(".product-name").textContent = product.name;
		card.querySelector(".product-description").textContent = product.description || "A thoughtful everyday essential.";
		card.querySelector(".product-price").textContent = money.format(product.price);

		const addButton = card.querySelector(".add-to-bag");
		addButton.disabled = product.stockQuantity === 0;
		addButton.querySelector("span").setAttribute("aria-hidden", "true");
		addButton.firstChild.textContent = product.stockQuantity === 0 ? "Out of stock" : "Add to bag ";
		addButton.addEventListener("click", () => addToCart(product.id));
		productGrid.append(card);
	});
}

function updateCart() {
	cartContent.replaceChildren();
	const itemCount = [...cart.values()].reduce((sum, item) => sum + item.quantity, 0);
	cartCount.textContent = String(itemCount);
	cartHeadingCount.textContent = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
	checkoutButton.disabled = itemCount === 0;

	if (itemCount === 0) {
		const empty = document.createElement("p");
		empty.className = "cart-empty";
		empty.textContent = "Nothing in your bag just yet. Take a look around.";
		cartContent.append(empty);
		return;
	}

	for (const item of cart.values()) {
		const row = document.createElement("div");
		row.className = "cart-item";
		const details = document.createElement("div");
		const name = document.createElement("div");
		name.className = "cart-item-name";
		name.textContent = item.product.name;
		const price = document.createElement("div");
		price.className = "cart-item-price";
		price.textContent = `${money.format(item.product.price)} each`;
		details.append(name, price);

		const quantityControl = document.createElement("div");
		quantityControl.className = "quantity-control";
		quantityControl.setAttribute("aria-label", `Quantity for ${item.product.name}`);
		const decrease = document.createElement("button");
		decrease.type = "button";
		decrease.textContent = "−";
		decrease.setAttribute("aria-label", `Remove one ${item.product.name}`);
		decrease.addEventListener("click", () => changeQuantity(item.product.id, -1));
		const quantity = document.createElement("span");
		quantity.textContent = String(item.quantity);
		const increase = document.createElement("button");
		increase.type = "button";
		increase.textContent = "+";
		increase.setAttribute("aria-label", `Add one ${item.product.name}`);
		increase.disabled = item.quantity >= item.product.stockQuantity;
		increase.addEventListener("click", () => changeQuantity(item.product.id, 1));
		quantityControl.append(decrease, quantity, increase);

		const lineTotal = document.createElement("div");
		lineTotal.className = "cart-line-total";
		lineTotal.textContent = money.format(item.product.price * item.quantity);
		row.append(details, quantityControl, lineTotal);
		cartContent.append(row);
	}
}

function addToCart(productId) {
	const product = products.find((candidate) => candidate.id === productId);
	if (!product || product.stockQuantity < 1) return;
	const existing = cart.get(productId);
	if (existing) {
		if (existing.quantity >= product.stockQuantity) {
			showNotice(`Only ${product.stockQuantity} ${product.name} available.`, true);
			return;
		}
		existing.quantity += 1;
	} else {
		cart.set(productId, { product, quantity: 1 });
	}
	hideNotice();
	updateCart();
}

function changeQuantity(productId, difference) {
	const item = cart.get(productId);
	if (!item) return;
	const nextQuantity = item.quantity + difference;
	if (nextQuantity < 1) cart.delete(productId);
	else if (nextQuantity <= item.product.stockQuantity) item.quantity = nextQuantity;
	updateCart();
}

async function loadProducts() {
	try {
		products = await api("/api/products");
		renderProducts();
	} catch (error) {
		productGrid.replaceChildren();
		productCount.textContent = "Collection unavailable";
		showNotice(`${error.message}. Make sure the Spring Boot application is running, then refresh.`, true);
	}
}

document.querySelector("#add-product-button").addEventListener("click", () => {
	productForm.reset();
	productFormError.hidden = true;
	productDialog.showModal();
	document.querySelector("#product-name").focus();
});

document.querySelector("#close-dialog-button").addEventListener("click", () => productDialog.close());

productDialog.addEventListener("click", (event) => {
	if (event.target === productDialog) productDialog.close();
});

productForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	productFormError.hidden = true;
	const form = new FormData(productForm);
	const submitButton = productForm.querySelector('button[type="submit"]');
	submitButton.disabled = true;

	try {
		await api("/api/products", {
			method: "POST",
			body: JSON.stringify({
				name: form.get("name").trim(),
				description: form.get("description").trim() || null,
				price: Number(form.get("price")),
				stockQuantity: Number(form.get("stockQuantity"))
			})
		});
		productDialog.close();
		showNotice("Product added to the collection.");
		await loadProducts();
	} catch (error) {
		productFormError.textContent = error.message;
		productFormError.hidden = false;
	} finally {
		submitButton.disabled = false;
	}
});

checkoutForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	if (cart.size === 0) return;
	checkoutButton.disabled = true;
	checkoutButton.firstChild.textContent = "Placing order ";

	try {
		const order = await api("/api/orders", {
			method: "POST",
			body: JSON.stringify({
				customerName: new FormData(checkoutForm).get("customerName").trim(),
				items: [...cart.values()].map(({ product, quantity }) => ({
					productId: product.id,
					quantity
				}))
			})
		});
		cart.clear();
		updateCart();
		checkoutForm.reset();
		showNotice(`Order #${order.id} placed — thank you! Total: ${money.format(order.totalAmount)}.`);
		await loadProducts();
	} catch (error) {
		showNotice(error.message, true);
		await loadProducts();
		updateCart();
	} finally {
		checkoutButton.firstChild.textContent = "Place order ";
		checkoutButton.disabled = cart.size === 0;
	}
});

updateCart();
loadProducts();
