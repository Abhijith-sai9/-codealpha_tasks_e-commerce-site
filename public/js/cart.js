// --- TOAST NOTIFICATION SYSTEM ---
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = '💡';
  if (type === 'success') icon = '🟢';
  else if (type === 'error') icon = '🔴';
  else if (type === 'warning') icon = '🟡';

  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <span class="toast-content">${message}</span>
  `;

  container.appendChild(toast);
  
  // Trigger slide-in reflow
  setTimeout(() => toast.classList.add('show'), 50);

  // Auto remove after 3.5 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

// --- GLOBAL CART STORE MANAGER ---
class MegaKartCart {
  constructor() {
    this.items = JSON.parse(localStorage.getItem('megakart_cart')) || [];
    this.initUI();
  }

  save() {
    localStorage.setItem('megakart_cart', JSON.stringify(this.items));
    this.render();
  }

  add(product, quantity = 1) {
    const existingItem = this.items.find(item => item.id === product.id);
    const requestedQty = existingItem ? existingItem.quantity + quantity : quantity;
    
    // Check if user requested more than in-stock inventory limit
    if (requestedQty > product.stock) {
      showToast(`Cannot add more. Limit is ${product.stock} items (current stock).`, 'warning');
      return false;
    }

    if (existingItem) {
      existingItem.quantity = requestedQty;
    } else {
      this.items.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        category: product.category,
        stock: product.stock,
        quantity: quantity
      });
    }

    this.save();
    showToast(`"${product.name}" added to cart!`, 'success');
    return true;
  }

  remove(productId) {
    const item = this.items.find(item => item.id === productId);
    if (!item) return;

    this.items = this.items.filter(item => item.id !== productId);
    this.save();
    showToast(`"${item.name}" removed from cart.`, 'info');
  }

  changeQuantity(productId, newQty) {
    const item = this.items.find(item => item.id === productId);
    if (!item) return;

    if (newQty < 1) {
      this.remove(productId);
      return;
    }

    if (newQty > item.stock) {
      showToast(`Only ${item.stock} units available in stock.`, 'warning');
      return;
    }

    item.quantity = newQty;
    this.save();
  }

  clear() {
    this.items = [];
    this.save();
  }

  get count() {
    return this.items.reduce((total, item) => total + item.quantity, 0);
  }

  get subtotal() {
    return this.items.reduce((total, item) => total + (item.price * item.quantity), 0);
  }

  initUI() {
    // Wait for DOM to load fully
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.bindEvents());
    } else {
      this.bindEvents();
    }
  }

  bindEvents() {
    // Open cart drawer
    const cartToggle = document.getElementById('cart-toggle');
    const cartClose = document.getElementById('cart-close');
    const cartOverlay = document.getElementById('cart-overlay');
    const cartDrawer = document.getElementById('cart-drawer');

    if (cartToggle) {
      cartToggle.addEventListener('click', (e) => {
        e.preventDefault();
        cartDrawer.classList.add('open');
        cartOverlay.classList.add('open');
      });
    }

    if (cartClose) {
      cartClose.addEventListener('click', () => {
        cartDrawer.classList.remove('open');
        cartOverlay.classList.remove('open');
      });
    }

    if (cartOverlay) {
      cartOverlay.addEventListener('click', () => {
        cartDrawer.classList.remove('open');
        cartOverlay.classList.remove('open');
      });
    }

    // Render initial load
    this.render();
  }

  render() {
    // 1. Sync header count badges
    const badge = document.getElementById('cart-badge');
    if (badge) {
      badge.textContent = this.count;
      badge.style.display = this.count > 0 ? 'flex' : 'none';
    }

    // 2. Sync slider items content
    const cartList = document.getElementById('drawer-cart-items');
    if (!cartList) return; // Not on page

    if (this.items.length === 0) {
      cartList.innerHTML = `
        <div style="text-align: center; margin-top: 3rem; color: var(--text-secondary);">
          <div style="font-size: 2.5rem; margin-bottom: 1rem;">🛒</div>
          <p>Your shopping cart is empty</p>
          <button onclick="document.getElementById('cart-close').click()" class="btn btn-secondary" style="margin-top: 1rem; width: 100%;">Continue Shopping</button>
        </div>
      `;
      
      const checkoutBtn = document.getElementById('drawer-checkout-btn');
      if (checkoutBtn) checkoutBtn.setAttribute('disabled', 'true');
    } else {
      cartList.innerHTML = this.items.map(item => `
        <div class="cart-item">
          <img src="${item.image}" alt="${item.name}" class="cart-item-img">
          <div class="cart-item-info">
            <h4 class="cart-item-title">${item.name}</h4>
            <p class="cart-item-price">₹${item.price.toLocaleString('en-IN')}</p>
            <div class="cart-item-qty">
              <button class="qty-btn" onclick="window.cart.changeQuantity('${item.id}', ${item.quantity - 1})">-</button>
              <span class="qty-val">${item.quantity}</span>
              <button class="qty-btn" onclick="window.cart.changeQuantity('${item.id}', ${item.quantity + 1})">+</button>
            </div>
          </div>
          <span class="cart-item-remove" title="Remove Item" onclick="window.cart.remove('${item.id}')">🗑️</span>
        </div>
      `).join('');

      const checkoutBtn = document.getElementById('drawer-checkout-btn');
      if (checkoutBtn) checkoutBtn.removeAttribute('disabled');
    }

    // 3. Sync subtotal value
    const totalEl = document.getElementById('drawer-cart-total');
    if (totalEl) {
      totalEl.textContent = `₹${this.subtotal.toLocaleString('en-IN')}`;
    }
  }
}

// Instantiate globally
window.cart = new MegaKartCart();
