const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = __dirname;
const TABLES = {
  users: path.join(DATA_DIR, 'users.json'),
  products: path.join(DATA_DIR, 'products.json'),
  orders: path.join(DATA_DIR, 'orders.json')
};

// Seed Products
const SEED_PRODUCTS = [
  {
    id: "prod_aurora_01",
    name: "MegaKart Aurora Keycap Set",
    price: 9999.00,
    description: "Premium PBT dye-sublimated cherry-profile keycaps featuring a breathtaking cosmic aurora gradient and space-grade durability.",
    category: "Keyboards",
    image: "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?q=80&w=600&auto=format&fit=crop",
    rating: 4.9,
    stock: 15,
    specs: {
      "Material": "PBT Dye-Sub",
      "Profile": "Cherry Profile",
      "Keys": "138 Keys",
      "Compatibility": "ANSI/ISO Standard MX Switches"
    }
  },
  {
    id: "prod_nexus_02",
    name: "Nexus H1 Wireless Headphones",
    price: 24999.00,
    description: "Ultra-premium active noise-canceling headphones. Studio-grade hybrid audio drivers tuned for absolute acoustic fidelity and pure comfort.",
    category: "Audio",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=600&auto=format&fit=crop",
    rating: 4.8,
    stock: 12,
    specs: {
      "Drivers": "40mm Beryllium Dynamic",
      "ANC": "Hybrid Active, 45dB Reduction",
      "Battery": "Up to 50 Hours",
      "Connectivity": "Bluetooth 5.3 & AptX Adaptive"
    }
  },
  {
    id: "prod_onyx_03",
    name: "Onyx Elite Mechanical Keyboard",
    price: 15999.00,
    description: "Compact 75% gasket-mounted aluminum keyboard. Equipped with hot-swappable linear gold switches and deep acoustic dampening.",
    category: "Keyboards",
    image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?q=80&w=600&auto=format&fit=crop",
    rating: 4.7,
    stock: 8,
    specs: {
      "Layout": "75% ANSI layout",
      "Switches": "Pre-lubed linear Gold Switches (Hot-swap)",
      "Mount": "Gasket Mount",
      "Body": "CNC Machined Aluminum"
    }
  },
  {
    id: "prod_chroma_04",
    name: "Chroma Flux Ambient Light Strip",
    price: 4999.00,
    description: "Sleek addressable smart RGBIC led light strip featuring high-density nodes, rhythmic sound syncing, and advanced app automation.",
    category: "Lighting",
    image: "https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=600&auto=format&fit=crop",
    rating: 4.6,
    stock: 25,
    specs: {
      "Length": "5 Meters / 16.4 Ft",
      "LED Type": "RGBIC Individually Addressable",
      "Integration": "Home Assistant, Alexa, Google",
      "Sound Sync": "Dedicated High-Sensitivity Mic"
    }
  },
  {
    id: "prod_aero_05",
    name: "Aero Glide Wireless Mouse",
    price: 8999.00,
    description: "Ultra-lightweight 49g competitive gaming and productivity mouse. Advanced 26,000 DPI optical sensor with frictionless PTFE feet.",
    category: "PC Accessories",
    image: "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?q=80&w=600&auto=format&fit=crop",
    rating: 4.9,
    stock: 20,
    specs: {
      "Weight": "49 Grams Ultra-light",
      "Sensor": "Viper-Precision 26K DPI",
      "Switches": "Optical Micro (90M Clicks)",
      "Polling Rate": "True 4,000Hz Wireless"
    }
  },
  {
    id: "prod_solaris_06",
    name: "Solaris Smart Chronograph",
    price: 29999.00,
    description: "Titanium smart watch blending classical high-end chronographic mechanics with blood oxygen tracking, AMOLED glass, and cellular sync.",
    category: "Smartwatches",
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=600&auto=format&fit=crop",
    rating: 4.8,
    stock: 6,
    specs: {
      "Chassis": "Aerospace Grade Titanium",
      "Display": "1.43\" Sapphire Glass AMOLED",
      "Sensors": "Heart Rate, SpO2, ECG, Altitude",
      "Waterproof": "10 ATM / 100 Meters"
    }
  }
];

class JSONDatabase {
  constructor() {
    this.locks = {};
  }

  // Simple mutual exclusion lock for file writing
  async acquireLock(tableName) {
    while (this.locks[tableName]) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    this.locks[tableName] = true;
  }

  releaseLock(tableName) {
    this.locks[tableName] = false;
  }

  async init() {
    // Ensure data directory exists
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
    } catch (err) {}

    // Initialize files if missing
    for (const [table, filePath] of Object.entries(TABLES)) {
      try {
        await fs.access(filePath);
      } catch (err) {
        // File doesn't exist, create it
        let defaultData = [];
        if (table === 'products') {
          defaultData = SEED_PRODUCTS;
        }
        await fs.writeFile(filePath, JSON.stringify(defaultData, null, 2), 'utf-8');
      }
    }
  }

  async read(tableName) {
    const filePath = TABLES[tableName];
    if (!filePath) throw new Error(`Unknown table: ${tableName}`);
    
    await this.acquireLock(tableName);
    try {
      const data = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(data);
    } finally {
      this.releaseLock(tableName);
    }
  }

  async write(tableName, data) {
    const filePath = TABLES[tableName];
    if (!filePath) throw new Error(`Unknown table: ${tableName}`);

    await this.acquireLock(tableName);
    try {
      await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } finally {
      this.releaseLock(tableName);
    }
  }

  async find(tableName, filterFn) {
    const data = await this.read(tableName);
    return filterFn ? data.filter(filterFn) : data;
  }

  async findOne(tableName, filterFn) {
    const data = await this.read(tableName);
    return data.find(filterFn) || null;
  }

  async insert(tableName, item) {
    const data = await this.read(tableName);
    const id = tableName.slice(0, 3) + '_' + Math.random().toString(36).substr(2, 9);
    const newItem = { id, ...item, createdAt: new Date().toISOString() };
    data.push(newItem);
    await this.write(tableName, data);
    return newItem;
  }

  async update(tableName, id, updates) {
    const data = await this.read(tableName);
    const index = data.findIndex(item => item.id === id);
    if (index === -1) return null;
    
    data[index] = { ...data[index], ...updates, updatedAt: new Date().toISOString() };
    await this.write(tableName, data);
    return data[index];
  }
}

const db = new JSONDatabase();
// Self-initialize on load
db.init().then(() => console.log('⚡ JSON Database initialized and seeded.')).catch(console.error);

module.exports = db;
