// --- SHOP PRODUCTS BROWSER & DETAILS VIEWER ---
class MegaKartShop {
  constructor() {
    this.products = [];
    this.activeCategory = '';
    this.init();
  }

  async init() {
    // Determine which page we are on
    const path = window.location.pathname;
    
    if (path.includes('product.html')) {
      await this.initProductDetails();
    } else {
      await this.initStorefront();
    }
  }

  // --- STOREFRONT FLOW ---
  async initStorefront() {
    await this.fetchProducts();
    this.bindCategoryEvents();
    this.bindSearchEvents();
  }

  async fetchProducts(category = '') {
    const grid = document.getElementById('products-grid');
    if (!grid) return;

    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 4rem; color: var(--text-secondary);">
        <div style="font-size: 2rem; animation: spin 1s linear infinite; display: inline-block;">🌀</div>
        <p style="margin-top: 1rem; font-family: var(--font-display);">Curating premium catalog...</p>
      </div>
    `;

    try {
      let url = '/api/products';
      if (category) url += `?category=${encodeURIComponent(category)}`;
      
      const res = await fetch(url);
      this.products = await res.json();
      
      this.renderProducts();
    } catch (err) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 4rem; color: var(--color-error);">
          <p>Failed to load products. Please refresh.</p>
        </div>
      `;
    }
  }

  renderProducts(list = null) {
    const productsList = list || this.products;
    const grid = document.getElementById('products-grid');
    if (!grid) return;
    if (productsList.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 4rem; color: var(--text-secondary);">
          <p>No products found matching your search.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = productsList.map(p => {
      const isOutOfStock = p.stock === 0;
      return `
        <article class="product-card">
          <div class="product-img-wrapper">
            <span class="product-tag">${p.category}</span>
            <span class="product-rating">★ ${p.rating.toFixed(1)}</span>
            <a href="/product.html?id=${p.id}">
              <img src="${p.image}" alt="${p.name}" class="product-img" loading="lazy">
            </a>
          </div>
          <div class="product-body">
            <h3 class="product-title">
              <a href="/product.html?id=${p.id}">${p.name}</a>
            </h3>
            <p class="product-desc">${p.description}</p>
            <div class="product-footer">
              <span class="product-price">₹${p.price.toLocaleString('en-IN')}</span>
              ${isOutOfStock 
                ? `<button class="btn btn-secondary" style="padding: 0.5rem 1rem; font-size: 0.85rem;" disabled>Out of Stock</button>`
                : `<button class="btn btn-primary" style="padding: 0.5rem 1rem; font-size: 0.85rem;" onclick="window.shop.addToCart('${p.id}')">Add to Cart</button>`
              }
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  bindSearchEvents() {
    const searchInput = document.getElementById('global-search');
    const searchBtn = document.getElementById('search-btn');

    if (!searchInput || !searchBtn) return;

    // Click handler
    searchBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.handleSearch(searchInput.value.trim());
    });

    // Enter key handler
    searchInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter') {
        this.handleSearch(searchInput.value.trim());
      }
      // Clear search on Escape
      if (e.key === 'Escape') {
        searchInput.value = '';
        this.handleSearch('');
      }
    });
  }

  handleSearch(query) {
    if (!query) {
      // restore category or all products
      this.renderProducts();
      return;
    }

    const q = query.toLowerCase();
    const filtered = this.products.filter(p => {
      return (
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    });

    this.renderProducts(filtered);
  }

  bindCategoryEvents() {
    const tabs = document.querySelectorAll('.category-item');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const cat = tab.getAttribute('data-category');
        this.activeCategory = cat;
        this.fetchProducts(cat);
      });
    });
  }

  // --- DETAILS VIEW FLOW ---
  async initProductDetails() {
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id');

    if (!productId) {
      window.location.href = '/index.html';
      return;
    }

    try {
      const res = await fetch(`/api/products/${productId}`);
      if (!res.ok) {
        throw new Error('Product not found');
      }

      const product = await res.json();
      this.renderProductDetails(product);
    } catch (err) {
      document.querySelector('.container').innerHTML = `
        <div style="text-align: center; padding: 6rem 2rem;">
          <h2 style="font-family: var(--font-display); font-size: 2rem; color: var(--color-error); margin-bottom: 1rem;">Oops! Item not found</h2>
          <p style="color: var(--text-secondary); margin-bottom: 2rem;">The product you are looking for does not exist in our system.</p>
          <a href="/" class="btn btn-primary">Return to Catalog</a>
        </div>
      `;
    }
  }

  renderProductDetails(product) {
    // Title
    document.title = `${product.name} | MegaKart Premium`;

    // 1. Dynamic Detail View Layout injection
    const detailView = document.getElementById('product-detail-view');
    if (!detailView) return;

    const isOutOfStock = product.stock === 0;
    
    // Construct specifications rows
    const specRows = Object.entries(product.specs || {}).map(([key, val]) => `
      <div class="spec-row">
        <span class="spec-label">${key}</span>
        <span class="spec-value">${val}</span>
      </div>
    `).join('');

    detailView.innerHTML = `
      <div class="detail-grid">
        <div class="detail-img-container">
          <img src="${product.image}" alt="${product.name}" class="detail-img">
        </div>
        
        <div class="detail-info">
          <span class="detail-category">${product.category}</span>
          <h1 class="detail-title">${product.name}</h1>
          
          <div class="detail-rating">
            <span>★ ${product.rating.toFixed(1)}</span>
            <span style="color: var(--text-muted); font-size: 0.9rem; font-weight: 400; margin-left: 0.5rem;">(Professional Spec)</span>
          </div>

          <div class="detail-price">₹${product.price.toLocaleString('en-IN')}</div>
          
          <p class="detail-desc">${product.description}</p>

          ${product.specs ? `
            <div class="detail-specs">
              <h3 class="detail-spec-title">Product Specifications</h3>
              <div class="spec-list">${specRows}</div>
            </div>
          ` : ''}

          <div style="margin-bottom: 2rem; display: flex; align-items: center; gap: 1rem;">
            <span style="font-size: 0.95rem; color: var(--text-secondary);">Availability:</span>
            <strong style="color: ${isOutOfStock ? 'var(--color-error)' : 'var(--color-success)'}; font-size: 0.95rem;">
              ${isOutOfStock ? 'Sold Out' : `In Stock (${product.stock} units available)`}
            </strong>
          </div>

          <div class="detail-actions">
            ${isOutOfStock ? `
              <button class="btn btn-secondary" style="width: 100%; height: 52px;" disabled>Sold Out</button>
            ` : `
              <div class="detail-qty-select">
                <label for="detail-qty" style="font-size: 0.85rem; color: var(--text-secondary);">QTY</label>
                <select id="detail-qty">
                  ${Array.from({ length: Math.min(product.stock, 5) }, (_, i) => i + 1)
                    .map(v => `<option value="${v}">${v}</option>`).join('')}
                </select>
              </div>
              <button class="btn btn-primary" style="flex-grow: 1; height: 52px; font-size: 1.05rem;" onclick="window.shop.addToCartFromDetails('${product.id}')">
                Add To Shopping Bag
              </button>
            `}
          </div>
        </div>
      </div>
    `;
  }

  // --- ACTIONS ---
  addToCart(productId) {
    const product = this.products.find(p => p.id === productId);
    if (product) {
      window.cart.add(product, 1);
    }
  }

  async addToCartFromDetails(productId) {
    const qtySelect = document.getElementById('detail-qty');
    const quantity = parseInt(qtySelect ? qtySelect.value : 1);

    try {
      const res = await fetch(`/api/products/${productId}`);
      const product = await res.json();
      
      const success = window.cart.add(product, quantity);
      if (success) {
        // Automatically open the cart drawer for great UX!
        document.getElementById('cart-toggle').click();
      }
    } catch (err) {
      showToast('Could not add item to bag. Please try again.', 'error');
    }
  }
}

// Instantiate globally
window.shop = new MegaKartShop();
