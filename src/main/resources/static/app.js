const productGrid = document.querySelector("#product-grid");
const productTemplate = document.querySelector("#product-template");
const productCount = document.querySelector("#product-count");
const notice = document.querySelector("#notice");
const cartContent = document.querySelector("#cart-content");
const cartCount = document.querySelector("#cart-count");
const cartHeadingCount = document.querySelector("#cart-heading-count");
const cartSubtotal = document.querySelector("#cart-subtotal");
const checkoutButton = document.querySelector("#checkout-button");
const checkoutForm = document.querySelector("#checkout-form");
const productDialog = document.querySelector("#product-dialog");
const productForm = document.querySelector("#product-form");
const productFormError = document.querySelector("#product-form-error");
const adminDialog = document.querySelector("#admin-dialog");
const adminForm = document.querySelector("#admin-form");
const adminDashboard = document.querySelector("#admin-dashboard");
const adminInventoryList = document.querySelector("#admin-inventory-list");
const adminOrderList = document.querySelector("#admin-order-list");
const inventoryTab = document.querySelector("#inventory-tab");
const ordersTab = document.querySelector("#orders-tab");
const inventoryPanel = document.querySelector("#inventory-panel");
const ordersPanel = document.querySelector("#orders-panel");
const editProductDialog = document.querySelector("#edit-product-dialog");
const editProductForm = document.querySelector("#edit-product-form");
const editProductError = document.querySelector("#edit-product-error");
const productSearch = document.querySelector("#product-search");
const inStockOnly = document.querySelector("#in-stock-only");
const productSort = document.querySelector("#product-sort");
const clearFiltersButton = document.querySelector("#clear-filters");

const cart = new Map();
const cartStorageKey = "learning-store-cart";
let products = [];
let cartRestored = false;
let noticeTimeout;
let adminAuthorization = null;
let pendingAdminLogin;
let ordersLoaded = false;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

async function api(path, options = {}) {
	const { adminAuthorization: authorization, ...requestOptions } = options;
	const headers = {
		...(requestOptions.body ? { "Content-Type": "application/json" } : {}),
		...requestOptions.headers,
		...(authorization ? { Authorization: `Basic ${authorization}` } : {})
	};
	const response = await fetch(path, { ...requestOptions, headers });

	if (!response.ok) {
		let message = `Request failed (${response.status})`;
		try {
			const body = await response.json();
			if (body.error) message = body.error;
		} catch {
			// Keep the HTTP status message when the server does not return JSON.
		}
		const error = new Error(message);
		error.status = response.status;
		throw error;
	}

	if (response.status === 204) return null;
	return response.json();
}

function requestAdminLogin() {
	adminForm.reset();
	return new Promise((resolve) => {
		pendingAdminLogin = resolve;
		adminDialog.showModal();
		document.querySelector("#admin-username").focus();
	});
}

function finishAdminLogin(authorization) {
	adminDialog.close();
	const resolve = pendingAdminLogin;
	pendingAdminLogin = null;
	if (resolve) resolve(authorization);
}

async function adminApi(path, options) {
	try {
		return await api(path, { ...options, adminAuthorization });
	} catch (error) {
		if (error.status !== 401) throw error;

		const authorization = await requestAdminLogin();
		if (!authorization) throw new Error("Administrator sign-in was cancelled.");

		adminAuthorization = authorization;
		try {
			return await api(path, { ...options, adminAuthorization });
		} catch (authenticationError) {
			adminAuthorization = null;
			if (authenticationError.status === 401) {
				throw new Error("Administrator credentials were not accepted. Please try again.");
			}
			throw authenticationError;
		}
	}
}

function showNotice(message, isError = false) {
	notice.textContent = message;
	notice.classList.toggle("error", isError);
	notice.setAttribute("role", isError ? "alert" : "status");
	clearTimeout(noticeTimeout);
	notice.hidden = false;
	if (!isError) {
		noticeTimeout = setTimeout(hideNotice, 4500);
	}
}

function hideNotice() {
	clearTimeout(noticeTimeout);
	notice.hidden = true;
	notice.textContent = "";
	notice.classList.remove("error");
}

function getVisibleProducts() {
	const searchTerm = productSearch.value.trim().toLocaleLowerCase();
	const filtered = products.filter((product) => {
		const matchesSearch = `${product.name} ${product.description || ""}`
				.toLocaleLowerCase().includes(searchTerm);
		return matchesSearch && (!inStockOnly.checked || product.stockQuantity > 0);
	});

	if (productSort.value === "name") {
		filtered.sort((first, second) => first.name.localeCompare(second.name));
	} else if (productSort.value === "price-low") {
		filtered.sort((first, second) => first.price - second.price);
	} else if (productSort.value === "price-high") {
		filtered.sort((first, second) => second.price - first.price);
	}
	return filtered;
}

function renderProducts() {
	productGrid.replaceChildren();
	const visibleProducts = getVisibleProducts();
	productCount.textContent = products.length === visibleProducts.length
			? `${products.length} ${products.length === 1 ? "considered good" : "considered goods"}`
			: `Showing ${visibleProducts.length} of ${products.length}`;
	clearFiltersButton.hidden = !productSearch.value && !inStockOnly.checked
			&& productSort.value === "featured";

	if (products.length === 0) {
		const empty = document.createElement("div");
		empty.className = "empty-state";
		const heading = document.createElement("div");
		heading.textContent = "The shelves are waiting.";
		const instruction = document.createElement("p");
		instruction.textContent = "Add your first product to start the collection.";
		const addButton = document.createElement("button");
		addButton.className = "button button-dark";
		addButton.type = "button";
		addButton.textContent = "Add a product";
		addButton.addEventListener("click", openProductDialog);
		empty.append(heading, instruction, addButton);
		productGrid.append(empty);
		return;
	}

	if (visibleProducts.length === 0) {
		const empty = document.createElement("div");
		empty.className = "empty-state";
		const heading = document.createElement("div");
		heading.textContent = "Nothing found this time.";
		const instruction = document.createElement("p");
		instruction.textContent = "Try another search or clear the filters.";
		const clearButton = document.createElement("button");
		clearButton.className = "button button-dark";
		clearButton.type = "button";
		clearButton.textContent = "Clear filters";
		clearButton.addEventListener("click", clearFilters);
		empty.append(heading, instruction, clearButton);
		productGrid.append(empty);
		return;
	}

	visibleProducts.forEach((product, index) => {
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
		addButton.setAttribute("aria-label", product.stockQuantity === 0
				? `${product.name} is sold out`
				: `Add ${product.name} to bag`);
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
	const total = [...cart.values()].reduce((sum, item) => sum + item.product.price * item.quantity, 0);
	cartSubtotal.textContent = money.format(total);
	checkoutButton.disabled = itemCount === 0;
	if (cartRestored) persistCart();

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
	showNotice(`${product.name} added to your bag.`);
}

function changeQuantity(productId, difference) {
	const item = cart.get(productId);
	if (!item) return;
	const nextQuantity = item.quantity + difference;
	if (nextQuantity < 1) cart.delete(productId);
	else if (nextQuantity <= item.product.stockQuantity) item.quantity = nextQuantity;
	updateCart();
}

function persistCart() {
	try {
		const savedCart = [...cart.values()].map(({ product, quantity }) => ({
			productId: product.id,
			quantity
		}));
		localStorage.setItem(cartStorageKey, JSON.stringify(savedCart));
	} catch (error) {
		console.error("Could not save the shopping bag in this browser.", error);
		showNotice("Your bag could not be saved in this browser.", true);
	}
}

function restoreCart() {
	try {
		const storedCart = localStorage.getItem(cartStorageKey);
		if (!storedCart) return;
		const savedItems = JSON.parse(storedCart);
		if (!Array.isArray(savedItems)) throw new Error("Saved bag has an unexpected format.");

		let skippedItems = false;
		for (const savedItem of savedItems) {
			const product = products.find((candidate) => candidate.id === savedItem.productId);
			if (!product || !Number.isInteger(savedItem.quantity) || savedItem.quantity < 1
					|| product.stockQuantity < 1) {
				skippedItems = true;
				continue;
			}
			const quantity = Math.min(savedItem.quantity, product.stockQuantity);
			if (quantity !== savedItem.quantity) skippedItems = true;
			cart.set(product.id, { product, quantity });
		}
		if (skippedItems) showNotice("Your bag was updated to match current stock.", true);
	} catch (error) {
		console.error("Could not restore the saved shopping bag.", error);
		showNotice("Your saved bag could not be restored; start a new bag.", true);
	}
}

function syncCartWithInventory() {
	let changed = false;
	for (const [productId, item] of cart) {
		const product = products.find((candidate) => candidate.id === productId);
		if (!product || product.stockQuantity < 1) {
			cart.delete(productId);
			changed = true;
		} else {
			item.product = product;
			if (item.quantity > product.stockQuantity) {
				item.quantity = product.stockQuantity;
				changed = true;
			}
		}
	}
	if (changed) showNotice("Your bag was updated to match current stock.", true);
}

async function loadProducts() {
	try {
		products = await api("/api/products");
		if (!cartRestored) {
			restoreCart();
			cartRestored = true;
		} else {
			syncCartWithInventory();
		}
		renderProducts();
		updateCart();
		if (adminDashboard.open && !ordersPanel.hidden) renderAdminOrders();
	} catch (error) {
		productGrid.replaceChildren();
		productCount.textContent = "Collection unavailable";
		const retry = document.createElement("button");
		retry.className = "button button-dark";
		retry.type = "button";
		retry.textContent = "Try again";
		retry.addEventListener("click", loadProducts);
		const message = document.createElement("div");
		message.className = "empty-state";
		message.textContent = `${error.message}. Check that the app and database are running.`;
		message.append(retry);
		productGrid.append(message);
		showNotice("We couldn't load the collection. Try again when the connection is back.", true);
	}
}

function renderAdminInventory() {
	adminInventoryList.replaceChildren();
	if (products.length === 0) {
		const empty = document.createElement("p");
		empty.className = "admin-empty";
		empty.textContent = "No products in the catalog yet.";
		adminInventoryList.append(empty);
		return;
	}

	for (const product of products) {
		const row = document.createElement("article");
		row.className = "admin-inventory-row";
		const info = document.createElement("div");
		const name = document.createElement("h3");
		name.className = "admin-product-name";
		name.textContent = product.name;
		const summary = document.createElement("p");
		summary.className = "admin-product-summary";
		summary.textContent = `${money.format(product.price)} · ${product.stockQuantity} in stock`;
		info.append(name, summary);

		const actions = document.createElement("div");
		actions.className = "admin-row-actions";
		const editButton = document.createElement("button");
		editButton.className = "admin-action-button";
		editButton.type = "button";
		editButton.textContent = "Edit";
		editButton.setAttribute("aria-label", `Edit ${product.name}`);
		editButton.addEventListener("click", () => openProductEditor(product));
		const deleteButton = document.createElement("button");
		deleteButton.className = "admin-action-button danger";
		deleteButton.type = "button";
		deleteButton.textContent = "Remove";
		deleteButton.setAttribute("aria-label", `Remove ${product.name}`);
		deleteButton.addEventListener("click", () => deleteProduct(product));
		actions.append(editButton, deleteButton);
		row.append(info, actions);
		adminInventoryList.append(row);
	}
}

function openProductEditor(product) {
	editProductForm.reset();
	editProductError.hidden = true;
	editProductForm.elements.id.value = product.id;
	editProductForm.elements.name.value = product.name;
	editProductForm.elements.description.value = product.description || "";
	editProductForm.elements.price.value = product.price;
	editProductForm.elements.stockQuantity.value = product.stockQuantity;
	editProductDialog.showModal();
	editProductForm.elements.name.focus();
}

async function deleteProduct(product) {
	if (!window.confirm(`Remove "${product.name}" from the catalog?`)) return;
	try {
		await adminApi(`/api/products/${product.id}`, { method: "DELETE" });
		showNotice(`${product.name} removed from the catalog.`);
		await loadProducts();
		renderAdminInventory();
	} catch (error) {
		showNotice(error.message, true);
	}
}

async function loadAdminOrders() {
	adminOrderList.replaceChildren();
	const loading = document.createElement("p");
	loading.className = "admin-empty";
	loading.textContent = "Loading orders…";
	adminOrderList.append(loading);

	try {
		const orders = await adminApi("/api/orders");
		ordersLoaded = true;
		renderAdminOrders(orders);
	} catch (error) {
		const message = document.createElement("p");
		message.className = "admin-empty error";
		message.textContent = error.message;
		const retry = document.createElement("button");
		retry.className = "admin-action-button";
		retry.type = "button";
		retry.textContent = "Try again";
		retry.addEventListener("click", loadAdminOrders);
		adminOrderList.replaceChildren(message, retry);
	}
}

function renderAdminOrders(orders) {
	if (orders) {
		orders.sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));
	}
	adminOrderList.replaceChildren();
	if (!ordersLoaded && !orders) return;
	if (orders && orders.length === 0) {
		const empty = document.createElement("p");
		empty.className = "admin-empty";
		empty.textContent = "No orders yet. New customer orders will show up here.";
		adminOrderList.append(empty);
		return;
	}
	if (!orders) {
		loadAdminOrders();
		return;
	}

	for (const order of orders) {
		const row = document.createElement("article");
		row.className = "admin-order-row";
		const topLine = document.createElement("div");
		topLine.className = "admin-order-topline";
		const title = document.createElement("h3");
		title.className = "admin-product-name";
		title.textContent = `Order #${order.id} · ${order.customerName}`;
		const total = document.createElement("strong");
		total.className = "admin-order-total";
		total.textContent = money.format(order.totalAmount);
		topLine.append(title, total);
		const date = document.createElement("p");
		date.className = "admin-product-summary";
		const parsedDate = new Date(order.createdAt);
		date.textContent = Number.isNaN(parsedDate.getTime())
				? "Date unavailable"
				: parsedDate.toLocaleString();
		const contents = document.createElement("p");
		contents.className = "admin-order-items";
		contents.textContent = order.items.map((item) => `${item.productName} × ${item.quantity}`).join(" · ");
		row.append(topLine, date, contents);
		adminOrderList.append(row);
	}
}

function openProductDialog() {
	productForm.reset();
	productFormError.hidden = true;
	productDialog.showModal();
	document.querySelector("#product-name").focus();
}

function clearFilters() {
	productSearch.value = "";
	inStockOnly.checked = false;
	productSort.value = "featured";
	renderProducts();
}

document.querySelector("#add-product-button").addEventListener("click", openProductDialog);
document.querySelector("#manage-store-button").addEventListener("click", () => {
	renderAdminInventory();
	adminDashboard.showModal();
	inventoryTab.focus();
});
document.querySelector("#close-dashboard-button").addEventListener("click", () => adminDashboard.close());
adminDashboard.addEventListener("click", (event) => {
	if (event.target === adminDashboard) adminDashboard.close();
});
inventoryTab.addEventListener("click", () => {
	inventoryTab.classList.add("active");
	ordersTab.classList.remove("active");
	inventoryTab.setAttribute("aria-selected", "true");
	ordersTab.setAttribute("aria-selected", "false");
	inventoryPanel.hidden = false;
	ordersPanel.hidden = true;
});
ordersTab.addEventListener("click", () => {
	ordersTab.classList.add("active");
	inventoryTab.classList.remove("active");
	ordersTab.setAttribute("aria-selected", "true");
	inventoryTab.setAttribute("aria-selected", "false");
	ordersPanel.hidden = false;
	inventoryPanel.hidden = true;
	loadAdminOrders();
});
document.querySelector("#dashboard-add-product").addEventListener("click", () => {
	adminDashboard.close();
	openProductDialog();
});
document.querySelector("#close-edit-dialog-button").addEventListener("click", () => editProductDialog.close());
document.querySelector("#cancel-edit-button").addEventListener("click", () => editProductDialog.close());
editProductDialog.addEventListener("click", (event) => {
	if (event.target === editProductDialog) editProductDialog.close();
});

editProductForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	editProductError.hidden = true;
	const form = new FormData(editProductForm);
	const saveButton = document.querySelector("#save-product-button");
	saveButton.disabled = true;
	try {
		await adminApi(`/api/products/${form.get("id")}`, {
			method: "PUT",
			body: JSON.stringify({
				name: form.get("name").trim(),
				description: form.get("description").trim() || null,
				price: Number(form.get("price")),
				stockQuantity: Number(form.get("stockQuantity"))
			})
		});
		editProductDialog.close();
		showNotice("Product details updated.");
		await loadProducts();
		renderAdminInventory();
	} catch (error) {
		editProductError.textContent = error.message;
		editProductError.hidden = false;
	} finally {
		saveButton.disabled = false;
	}
});
productSearch.addEventListener("input", renderProducts);
inStockOnly.addEventListener("change", renderProducts);
productSort.addEventListener("change", renderProducts);
clearFiltersButton.addEventListener("click", clearFilters);

document.querySelector("#close-dialog-button").addEventListener("click", () => productDialog.close());

productDialog.addEventListener("click", (event) => {
	if (event.target === productDialog) productDialog.close();
});

adminForm.addEventListener("submit", (event) => {
	event.preventDefault();
	const form = new FormData(adminForm);
	const bytes = new TextEncoder().encode(`${form.get("username").trim()}:${form.get("password")}`);
	let binary = "";
	bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
	finishAdminLogin(btoa(binary));
});

document.querySelector("#close-admin-dialog-button").addEventListener("click", () => finishAdminLogin(null));
document.querySelector("#cancel-admin-login-button").addEventListener("click", () => finishAdminLogin(null));
adminDialog.addEventListener("cancel", (event) => {
	event.preventDefault();
	finishAdminLogin(null);
});
adminDialog.addEventListener("click", (event) => {
	if (event.target === adminDialog) finishAdminLogin(null);
});

productForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	productFormError.hidden = true;
	const form = new FormData(productForm);
	const submitButton = productForm.querySelector('button[type="submit"]');
	submitButton.disabled = true;

	try {
		await adminApi("/api/products", {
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
		if (adminDashboard.open) renderAdminInventory();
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
