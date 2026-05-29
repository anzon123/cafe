require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'restaurant_website'
};
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

const pool = mysql.createPool(dbConfig);

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

async function ensureDatabase() {
  const connection = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password
  });

  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
  await connection.end();
}

async function initializeSchema() {
  await ensureDatabase();
  const connection = await mysql.createConnection(dbConfig);
  const schema = `
    CREATE TABLE IF NOT EXISTS categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category_id INT NOT NULL,
      name VARCHAR(150) NOT NULL,
      description TEXT,
      price DECIMAL(10,2) NOT NULL,
      image_url VARCHAR(255),
      featured BOOLEAN DEFAULT FALSE,
      available BOOLEAN DEFAULT TRUE,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('customer','admin') DEFAULT 'customer',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) NOT NULL,
      phone VARCHAR(40),
      reservation_date DATE NOT NULL,
      reservation_time TIME NOT NULL,
      guests INT NOT NULL,
      notes TEXT,
      status VARCHAR(40) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      customer_name VARCHAR(120) NOT NULL,
      customer_email VARCHAR(160) NOT NULL,
      items JSON NOT NULL,
      total DECIMAL(10,2) NOT NULL,
      payment_method VARCHAR(80) NOT NULL,
      status VARCHAR(40) DEFAULT 'pending',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      method VARCHAR(80) NOT NULL,
      status VARCHAR(40) DEFAULT 'completed',
      paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      name VARCHAR(120) NOT NULL,
      rating INT NOT NULL,
      comment TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) NOT NULL,
      subject VARCHAR(160),
      message TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const statements = schema.split(';').map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) {
    await connection.query(statement);
  }

  await seedData(connection);
  await connection.end();
}

async function seedData(connection) {
  const categories = [
    ['Starters', 'Fresh small plates and appetizers'],
    ['Mains', 'Signature dishes and daily specials'],
    ['Desserts', 'Sweet finishes and pastries'],
    ['Drinks', 'Craft beverages and cold drinks']
  ];

  for (const [name, description] of categories) {
    await connection.query('INSERT IGNORE INTO categories (name, description) VALUES (?, ?)', [name, description]);
  }

  const menuItems = [
    [1, 'Truffle Mushroom Soup', 'Creamy roasted mushrooms with truffle oil', 12.50, 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80', true, true],
    [2, 'Forest Fire Grilled Salmon', 'Charred salmon with lemon herb butter', 24.90, 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80', true, true],
    [2, 'Chef Signature Pasta', 'Handmade pasta with basil pesto and roasted tomatoes', 18.75, 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80', true, true],
    [3, 'Chocolate Lava Cake', 'Warm chocolate cake with molten center', 9.50, 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80', true, true],
    [4, 'Citrus Sparkling Cooler', 'Fresh citrus and sparkling spring water', 7.25, 'https://images.unsplash.com/photo-1517705008128-361805f42e86?auto=format&fit=crop&w=800&q=80', false, true]
  ];

  for (const item of menuItems) {
    await connection.query(
      'INSERT IGNORE INTO menu_items (category_id, name, description, price, image_url, featured, available) VALUES (?, ?, ?, ?, ?, ?, ?)',
      item
    );
  }

  const adminPassword = await bcrypt.hash('admin123', 10);
  await connection.query('INSERT IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', ['Admin User', 'admin@example.com', adminPassword, 'admin']);

  await connection.query('INSERT IGNORE INTO reviews (user_id, name, rating, comment) VALUES (?, ?, ?, ?)', [1, 'Avery M.', 5, 'Elegant dining, friendly staff, and every dish felt thoughtfully crafted.']);
  await connection.query('INSERT IGNORE INTO reviews (user_id, name, rating, comment) VALUES (?, ?, ?, ?)', [1, 'Jordan P.', 4, 'Great ambiance and excellent service. The chef special is unforgettable.']);
}

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY name');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/menu', async (req, res) => {
  try {
    const search = req.query.search || '';
    const categoryId = req.query.category_id;
    let sql = `
      SELECT mi.*, c.name as category_name
      FROM menu_items mi
      INNER JOIN categories c ON c.id = mi.category_id
      WHERE mi.available = TRUE
    `;
    const params = [];

    if (search) {
      sql += ' AND (mi.name LIKE ? OR mi.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (categoryId) {
      sql += ' AND mi.category_id = ?';
      params.push(categoryId);
    }

    sql += ' ORDER BY mi.featured DESC, mi.name';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const hash = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', [name, email, hash, 'customer']);
    res.json({ message: 'User registered successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '12h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ? AND role = ?', [email, 'admin']);
    if (!rows.length) return res.status(401).json({ error: 'Invalid admin credentials' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid admin credentials' });

    const token = jwt.sign({ id: user.id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '12h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/reservations', async (req, res) => {
  try {
    const { name, email, phone, reservation_date, reservation_time, guests, notes } = req.body;
    const [result] = await pool.query(
      'INSERT INTO reservations (name, email, phone, reservation_date, reservation_time, guests, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, phone, reservation_date, reservation_time, guests, notes || '', 'pending']
    );
    res.json({ id: result.insertId, status: 'pending' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { customer_name, customer_email, items, total, payment_method } = req.body;
    let userId = null;

    if (customer_email) {
      const [userRows] = await pool.query('SELECT id FROM users WHERE email = ?', [customer_email]);
      if (userRows.length) {
        userId = userRows[0].id;
      }
    }

    const [result] = await pool.query(
      'INSERT INTO orders (user_id, customer_name, customer_email, items, total, payment_method, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, customer_name, customer_email, JSON.stringify(items), total, payment_method, 'confirmed']
    );
    await pool.query('INSERT INTO payments (order_id, amount, method, status) VALUES (?, ?, ?, ?)', [result.insertId, total, payment_method, 'completed']);
    res.json({ id: result.insertId, status: 'confirmed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/orders/history', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM orders WHERE user_id = ? OR customer_email = ? ORDER BY created_at DESC',
      [req.user.id, req.user.email]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/reviews', async (req, res) => {
  try {
    const { name, rating, comment } = req.body;
    const [result] = await pool.query('INSERT INTO reviews (name, rating, comment) VALUES (?, ?, ?)', [name, rating, comment]);
    res.json({ id: result.insertId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/reviews', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM reviews ORDER BY created_at DESC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/contact', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    const [result] = await pool.query('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)', [name, email, subject, message]);
    res.json({ id: result.insertId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/stats', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const [menuCount] = await pool.query('SELECT COUNT(*) as total FROM menu_items');
    const [orderCount] = await pool.query('SELECT COUNT(*) as total FROM orders');
    const [reservationCount] = await pool.query('SELECT COUNT(*) as total FROM reservations');
    const [reviewCount] = await pool.query('SELECT COUNT(*) as total FROM reviews');
    const [sales] = await pool.query('SELECT COALESCE(SUM(total), 0) as total FROM orders');

    res.json({
      menuItems: menuCount[0].total,
      orders: orderCount[0].total,
      reservations: reservationCount[0].total,
      reviews: reviewCount[0].total,
      sales: Number(sales[0].total || 0)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/menu', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT mi.*, c.name AS category_name
      FROM menu_items mi
      INNER JOIN categories c ON c.id = mi.category_id
      ORDER BY mi.featured DESC, mi.name
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/admin/menu', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { category_id, name, description, price, image_url, featured, available } = req.body;
    const [result] = await pool.query(
      'INSERT INTO menu_items (category_id, name, description, price, image_url, featured, available) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [category_id, name, description, price, image_url, featured ? 1 : 0, available !== undefined ? (available ? 1 : 0) : 1]
    );
    res.json({ id: result.insertId, message: 'Menu item created' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/menu/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { category_id, name, description, price, image_url, featured, available } = req.body;
    await pool.query(
      'UPDATE menu_items SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, featured = ?, available = ? WHERE id = ?',
      [category_id, name, description, price, image_url, featured ? 1 : 0, available ? 1 : 0, req.params.id]
    );
    res.json({ message: 'Menu item updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/admin/menu/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM menu_items WHERE id = ?', [req.params.id]);
    res.json({ message: 'Menu item deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/orders', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/orders/:id/status', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { status } = req.body;
    await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Order status updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/reservations', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM reservations ORDER BY reservation_date, reservation_time');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/reservations/:id/status', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { status } = req.body;
    await pool.query('UPDATE reservations SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Reservation updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/feedback', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const [contactRows] = await pool.query('SELECT * FROM contact_messages ORDER BY created_at DESC');
    const [reviewRows] = await pool.query('SELECT * FROM reviews ORDER BY created_at DESC');
    res.json({ contactMessages: contactRows, reviews: reviewRows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

async function bootstrap() {
  try {
    await initializeSchema();
    app.listen(PORT, () => {
      console.log(`Restaurant website running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
