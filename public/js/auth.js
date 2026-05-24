// --- AUTHENTICATION & ORDER ACTIONS MANAGER ---
class MegaKartAuth {
  constructor() {
    this.user = null;
    this.init();
  }

  async init() {
    await this.checkSession();
    this.bindEvents();
    
    // If on checkout page, ensure we are logged in
    if (window.location.pathname.includes('checkout.html') && !this.user) {
      // Allow session verification to settle, then redirect
      setTimeout(() => {
        if (!this.user) {
          showToast('Please login to process your order.', 'warning');
          setTimeout(() => {
            window.location.href = '/auth.html?redirect=checkout.html';
          }, 1500);
        }
      }, 300);
    }
  }

  async checkSession() {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      this.user = data.user;
      this.updateNavbarUI();
      
      // If we are on the storefront, update order history drawer/section if active
      if (document.getElementById('orders-section')) {
        this.renderOrderHistory();
      }
    } catch (err) {
      console.error('Session validation failed:', err);
    }
  }

  bindEvents() {
    // Intercept login form
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }

    // Intercept register form
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => this.handleRegister(e));
    }
  }

  updateNavbarUI() {
    const userContainer = document.getElementById('user-navbar-section');
    if (!userContainer) return;

    if (this.user) {
      // User is logged in, show username and logout option
      userContainer.innerHTML = `
        <div style="display: flex; align-items: center; gap: 1rem;">
          <span style="font-size: 0.9rem; color: var(--text-secondary);">
            Hello, <strong style="color: var(--text-primary); font-family: var(--font-display);">${this.user.name}</strong>
          </span>
          <a href="/#orders-section" onclick="document.getElementById('orders-section')?.scrollIntoView({behavior: 'smooth'})" class="btn btn-secondary" style="padding: 0.4rem 0.8rem; font-size: 0.85rem;">
            📦 My Orders
          </a>
          <button onclick="window.auth.handleLogout()" class="btn btn-secondary" style="padding: 0.4rem 0.8rem; font-size: 0.85rem; border-color: rgba(239, 68, 68, 0.2); color: var(--color-error);">
            Logout
          </button>
        </div>
      `;
      
      // Display orders section on main page if logged in
      const ordersSec = document.getElementById('orders-section');
      if (ordersSec) ordersSec.style.display = 'block';
    } else {
      // User is logged out, show Login button
      userContainer.innerHTML = `
        <a href="/auth.html" class="btn btn-primary" style="padding: 0.5rem 1.2rem; font-size: 0.9rem;">
          Sign In
        </a>
      `;
      
      // Hide orders section on main page if logged out
      const ordersSec = document.getElementById('orders-section');
      if (ordersSec) ordersSec.style.display = 'none';
    }
  }

  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      showToast(data.message, 'success');
      this.user = data.user;
      
      // Follow redirect or go to store
      const urlParams = new URLSearchParams(window.location.search);
      const redirect = urlParams.get('redirect') || 'index.html';
      
      setTimeout(() => {
        window.location.href = '/' + redirect;
      }, 1000);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      showToast(data.message, 'success');
      this.user = data.user;
      
      const urlParams = new URLSearchParams(window.location.search);
      const redirect = urlParams.get('redirect') || 'index.html';

      setTimeout(() => {
        window.location.href = '/' + redirect;
      }, 1000);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async handleLogout() {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      const data = await res.json();
      showToast(data.message, 'info');
      this.user = null;
      this.updateNavbarUI();
      
      setTimeout(() => {
        window.location.href = '/';
      }, 1000);
    } catch (err) {
      showToast('Logout request failed', 'error');
    }
  }

  async renderOrderHistory() {
    const listContainer = document.getElementById('order-history-list');
    if (!listContainer) return;

    try {
      const res = await fetch('/api/orders');
      if (!res.ok) throw new Error();

      const orders = await res.json();

      if (orders.length === 0) {
        listContainer.innerHTML = `
          <div style="text-align: center; padding: 3rem; color: var(--text-secondary);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">📦</div>
            <p>You haven't placed any orders yet.</p>
          </div>
        `;
        return;
      }

      listContainer.innerHTML = orders.map(order => `
        <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 1.5rem; margin-bottom: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E7E7E7; padding-bottom: 1rem; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem;">
            <div>
              <p style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 600;">ORDER ID</p>
              <h4 style="font-size: 0.95rem; font-weight: 700;">${order.id}</h4>
            </div>
            <div>
              <p style="font-size: 0.75rem; color: var(--text-secondary); text-align: right; font-weight: 600;">DATE</p>
              <p style="font-size: 0.9rem; font-weight: 500;">${new Date(order.createdAt).toLocaleDateString()}</p>
            </div>
            <div>
              <p style="font-size: 0.75rem; color: var(--text-secondary); text-align: right; font-weight: 600;">STATUS</p>
              <span style="font-size: 0.8rem; font-weight: 700; text-transform: uppercase; color: var(--color-success); border: 1px solid rgba(0,118,0,0.3); background: rgba(0,118,0,0.05); padding: 0.2rem 0.6rem; border-radius: 3px;">
                ${order.status}
              </span>
            </div>
            <div>
              <p style="font-size: 0.75rem; color: var(--text-secondary); text-align: right; font-weight: 600;">TOTAL</p>
              <p style="font-size: 1.1rem; font-weight: 700; color: #B12704;">₹${order.total.toLocaleString('en-IN')}</p>
            </div>
          </div>
          
          <div style="display: flex; flex-direction: column; gap: 1rem;">
            ${order.items.map(item => `
              <div style="display: flex; gap: 1rem; align-items: center;">
                <img src="${item.image}" alt="${item.name}" style="width: 50px; height: 50px; border-radius: 4px; object-fit: contain; background: #F7F7F7; border: 1px solid #E7E7E7;">
                <div style="flex-grow: 1;">
                  <h5 style="font-size: 0.9rem; font-weight: 600;">${item.name}</h5>
                  <p style="font-size: 0.8rem; color: var(--text-secondary); font-weight: 500;">₹${item.price.toLocaleString('en-IN')} x ${item.quantity}</p>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `).join('');
    } catch (err) {
      listContainer.innerHTML = `
        <p style="text-align: center; padding: 2rem; color: var(--color-error);">Failed to load order history.</p>
      `;
    }
  }
}

// Instantiate globally
window.auth = new MegaKartAuth();
