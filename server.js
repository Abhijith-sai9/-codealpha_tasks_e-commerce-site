const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./data/db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'megakart_cosmic_secret_key_2026';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve Static Frontend Files
app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
const authenticateUser = async (req, res, next) => {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please login.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await db.findOne('users', u => u.id === decoded.userId);
    if (!user) {
      res.clearCookie('token');
      return res.status(401).json({ error: 'User session invalid. Please log in again.' });
    }
    
    // Attach user (excluding password) to request
    const { password, ...userWithoutPassword } = user;
    req.user = userWithoutPassword;
    next();
  } catch (error) {
    res.clearCookie('token');
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
};

// ----------------------------------------------------
// AUTHENTICATION ENDPOINTS
// ----------------------------------------------------

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields (name, email, password) are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Check if user already exists
    const existingUser = await db.findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const newUser = await db.insert('users', {
      name,
      email: email.toLowerCase(),
      password: hashedPassword
    });

    // Generate JWT Token
    const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, { expiresIn: '7d' });

    // Set Token Cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(201).json({
      message: 'Account registered successfully.',
      user: { id: newUser.id, name: newUser.name, email: newUser.email }
    });
  } catch (error) {
    console.error('Registration Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Find User
    const user = await db.findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Verify Password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Generate JWT Token
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    // Set Token Cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.json({
      message: 'Logged in successfully.',
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully.' });
});

// Current User Context (Session Recovery)
app.get('/api/auth/me', async (req, res) => {
  const token = req.cookies.token;
  if (!token) {
    return res.json({ user: null });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await db.findOne('users', u => u.id === decoded.userId);
    if (!user) {
      res.clearCookie('token');
      return res.json({ user: null });
    }
    const { password, ...userWithoutPassword } = user;
    res.json({ user: userWithoutPassword });
  } catch (error) {
    res.clearCookie('token');
    res.json({ user: null });
  }
});

// ----------------------------------------------------
// PRODUCT ENDPOINTS
// ----------------------------------------------------

// List products
app.get('/api/products', async (req, res) => {
  try {
    const { category } = req.query;
    let products;
    
    if (category) {
      products = await db.find('products', p => p.category.toLowerCase() === category.toLowerCase());
    } else {
      products = await db.read('products');
    }
    
    res.json(products);
  } catch (error) {
    console.error('Fetch Products Error:', error);
    res.status(500).json({ error: 'Failed to retrieve products.' });
  }
});

// Single product details
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.findOne('products', p => p.id === req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json(product);
  } catch (error) {
    console.error('Fetch Single Product Error:', error);
    res.status(500).json({ error: 'Failed to retrieve product details.' });
  }
});

// ----------------------------------------------------
// ORDER & CHECKOUT ENDPOINTS
// ----------------------------------------------------

// Place an order
app.post('/api/orders', authenticateUser, async (req, res) => {
  try {
    const { items, shipping, paymentMethod } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Your shopping cart is empty.' });
    }

    if (!shipping || !shipping.name || !shipping.address || !shipping.city || !shipping.postalCode) {
      return res.status(400).json({ error: 'Shipping details are incomplete.' });
    }

    const allProducts = await db.read('products');
    const processedItems = [];
    let orderTotal = 0;

    // Validate stock and prepare order items
    for (const item of items) {
      const dbProduct = allProducts.find(p => p.id === item.id);
      if (!dbProduct) {
        return res.status(400).json({ error: `Product "${item.name}" not found.` });
      }

      if (dbProduct.stock < item.quantity) {
        return res.status(400).json({ 
          error: `Insufficient stock for "${dbProduct.name}". Only ${dbProduct.stock} left in stock.` 
        });
      }

      processedItems.push({
        productId: dbProduct.id,
        name: dbProduct.name,
        price: dbProduct.price,
        quantity: item.quantity,
        image: dbProduct.image
      });

      orderTotal += dbProduct.price * item.quantity;
    }

    // Deduct stock levels in database
    for (const item of items) {
      const dbProduct = allProducts.find(p => p.id === item.id);
      const newStock = dbProduct.stock - item.quantity;
      await db.update('products', dbProduct.id, { stock: newStock });
    }

    // Insert Order record
    const newOrder = await db.insert('orders', {
      userId: req.user.id,
      items: processedItems,
      total: parseFloat(orderTotal.toFixed(2)),
      shipping,
      paymentMethod: paymentMethod || 'card',
      status: 'Processing'
    });

    res.status(201).json({
      message: 'Order processed successfully.',
      order: newOrder
    });
  } catch (error) {
    console.error('Order processing error:', error);
    res.status(500).json({ error: 'Failed to complete order. Please try again.' });
  }
});

// View active user's orders history
app.get('/api/orders', authenticateUser, async (req, res) => {
  try {
    const orders = await db.find('orders', o => o.userId === req.user.id);
    // Sort from newest to oldest
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(orders);
  } catch (error) {
    console.error('Fetch Orders Error:', error);
    res.status(500).json({ error: 'Failed to retrieve order history.' });
  }
});

// Wildcard route to handle client side direct page navigation
app.get('*', (req, res, next) => {
  // If requesting api files or static assets with file extensions, skip redirection
  if (req.url.startsWith('/api') || req.url.includes('.')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Express Listener
app.listen(PORT, () => {
  console.log(`🚀 MegaKart server streaming live on http://localhost:${PORT}`);
});
