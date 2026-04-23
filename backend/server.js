// ============================================================
//  QUICKCART — BACKEND API SERVER
//  Subject: ADBMS Project — Smart Billing System
// ============================================================
//  SETUP:
//  1. npm install express mysql2 cors
//  2. Change password below to your MySQL root password
//  3. node server.js
//  4. API runs at http://localhost:3001
// ============================================================

const express = require('express');
const mysql   = require('mysql2/promise');
const cors    = require('cors');
const app     = express();

app.use(cors());
app.use(express.json());

// ── DB CONNECTION ─────────────────────────────────────────
const pool = mysql.createPool({
  host:             '127.0.0.1',
  user:             'root',           // ← your MySQL username
  password:         'Vaibhav@2006',  // ← CHANGE THIS to your MySQL password
  database:         'quickcart',
  port:             3307,
  waitForConnections: true,
  connectionLimit:  10,
  charset:          'utf8mb4'
});

// Helper
const db = async (sql, params=[]) => {
  const [rows] = await pool.execute(sql, params);
  return rows;
};

// ══════════════════════════════════════════════════════════
//  DASHBOARD STATS
// ══════════════════════════════════════════════════════════
app.get('/api/stats', async (req, res) => {
  try {
    const revenue       = await db(`SELECT COALESCE(SUM(final_amount),0) AS total FROM Bill WHERE payment_status='paid'`);
    const sessions      = await db(`SELECT COUNT(*) AS total FROM Session`);
    const bills         = await db(`SELECT COUNT(*) AS total FROM Bill`);
    const avg           = await db(`SELECT COALESCE(AVG(final_amount),0) AS avg FROM Bill WHERE payment_status='paid'`);
    const stores        = await db(`SELECT COUNT(*) AS total FROM Store`);
    const customers     = await db(`SELECT COUNT(*) AS total FROM Customer`);
    const pending       = await db(`SELECT COUNT(*) AS total FROM Bill WHERE payment_status='pending'`);
    const activeSessions= await db(`SELECT COUNT(*) AS total FROM Session WHERE session_status='active'`);
    res.json({
      revenue:        revenue[0].total,
      sessions:       sessions[0].total,
      bills:          bills[0].total,
      avg:            avg[0].avg,
      stores:         stores[0].total,
      customers:      customers[0].total,
      pending:        pending[0].total,
      activeSessions: activeSessions[0].total
    });
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  STORES
// ══════════════════════════════════════════════════════════
app.get('/api/stores', async (req, res) => {
  try {
    const rows = await db(`
      SELECT s.*,
             COUNT(DISTINCT p.product_id)  AS product_count,
             COUNT(DISTINCT g.guard_id)    AS guard_count,
             COALESCE(SUM(b.final_amount), 0) AS revenue_mtd
      FROM Store s
      LEFT JOIN Product p   ON p.store_id  = s.store_id
      LEFT JOIN Guard g     ON g.store_id  = s.store_id
      LEFT JOIN Session ses ON ses.store_id = s.store_id
      LEFT JOIN Bill b ON b.session_id     = ses.session_id
        AND b.payment_status = 'paid'
        AND MONTH(b.generated_at) = MONTH(CURDATE())
        AND YEAR(b.generated_at)  = YEAR(CURDATE())
      GROUP BY s.store_id
      ORDER BY s.created_at DESC`);
    res.json(rows);
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/stores', async (req, res) => {
  try {
    const {store_name, store_location, contact_email, contact_phone} = req.body;
    if(!store_name || !store_location) return res.status(400).json({error:'store_name and store_location are required'});
    const r = await db(
      `INSERT INTO Store (store_name, store_location, contact_email, contact_phone) VALUES (?,?,?,?)`,
      [store_name, store_location, contact_email||null, contact_phone||null]
    );
    res.json({success: true, store_id: r.insertId});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// Per-store analytics
app.get('/api/stores/:id/analytics', async (req, res) => {
  try {
    const id = req.params.id;
    const [revenue]    = await db(`SELECT COALESCE(SUM(b.final_amount),0) AS total FROM Bill b JOIN Session s ON s.session_id=b.session_id WHERE s.store_id=? AND b.payment_status='paid'`,[id]);
    const [sessions]   = await db(`SELECT COUNT(*) AS total FROM Session WHERE store_id=?`,[id]);
    const [products]   = await db(`SELECT COUNT(*) AS total FROM Product WHERE store_id=? AND is_active=1`,[id]);
    const topProducts  = await db(`SELECT p.product_name, SUM(bi.quantity) AS units_sold, SUM(bi.subtotal) AS revenue FROM Bill_Items bi JOIN Product p ON p.product_id=bi.product_id JOIN Bill b ON b.bill_id=bi.bill_id JOIN Session s ON s.session_id=b.session_id WHERE s.store_id=? AND b.payment_status='paid' GROUP BY bi.product_id ORDER BY revenue DESC LIMIT 5`,[id]);
    const lowStock     = await db(`SELECT product_name, stock_quantity FROM Product WHERE store_id=? AND stock_quantity < 20 AND is_active=1 ORDER BY stock_quantity ASC`,[id]);
    const dailyRev     = await db(`SELECT DATE(b.generated_at) AS date, SUM(b.final_amount) AS revenue FROM Bill b JOIN Session s ON s.session_id=b.session_id WHERE s.store_id=? AND b.payment_status='paid' AND b.generated_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) GROUP BY DATE(b.generated_at) ORDER BY date ASC`,[id]);
    res.json({revenue: revenue[0].total, sessions: sessions[0].total, products: products[0].total, topProducts, lowStock, dailyRev});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  PRODUCTS
// ══════════════════════════════════════════════════════════
app.get('/api/products', async (req, res) => {
  try {
    const {store_id, category_id} = req.query;
    let sql = `SELECT p.*, c.category_name, st.store_name FROM Product p JOIN Category c ON c.category_id=p.category_id JOIN Store st ON st.store_id=p.store_id WHERE 1=1`;
    const params = [];
    if(store_id)    { sql += ` AND p.store_id=?`;    params.push(store_id); }
    if(category_id) { sql += ` AND p.category_id=?`; params.push(category_id); }
    sql += ` ORDER BY p.created_at DESC`;
    res.json(await db(sql, params));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/products', async (req, res) => {
  try {
    const {store_id, category_id, product_name, barcode, price, stock_quantity, unit} = req.body;
    if(!product_name || !barcode || !store_id || !category_id) return res.status(400).json({error:'Missing required fields'});
    const r = await db(
      `INSERT INTO Product (store_id, category_id, product_name, barcode, price, stock_quantity, unit) VALUES (?,?,?,?,?,?,?)`,
      [store_id, category_id, product_name, barcode, price||0, stock_quantity||0, unit||'piece']
    );
    res.json({success: true, product_id: r.insertId});
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.patch('/api/products/:id', async (req, res) => {
  try {
    const {product_name, price, is_active} = req.body;
    await db(`UPDATE Product SET product_name=COALESCE(?,product_name), price=COALESCE(?,price), is_active=COALESCE(?,is_active) WHERE product_id=?`,
             [product_name||null, price||null, is_active??null, req.params.id]);
    res.json({success: true});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// Direct stock adjustment (logs to Inventory_History)
app.patch('/api/products/:id/stock', async (req, res) => {
  try {
    const {qty_change, change_type} = req.body;
    const [prod] = await db(`SELECT stock_quantity FROM Product WHERE product_id=?`, [req.params.id]);
    if(!prod) return res.status(404).json({error: 'Product not found'});
    const newQty = prod.stock_quantity + qty_change;
    if(newQty < 0) return res.status(400).json({error: 'Stock cannot go below 0'});
    await db(`UPDATE Product SET stock_quantity=? WHERE product_id=?`, [newQty, req.params.id]);
    await db(`INSERT INTO Inventory_History (product_id, change_type, qty_before, qty_change, qty_after) VALUES (?,?,?,?,?)`,
             [req.params.id, change_type||'adjustment', prod.stock_quantity, qty_change, newQty]);
    res.json({success: true, new_stock: newQty});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  RESTOCK via stored procedure
// ══════════════════════════════════════════════════════════
app.post('/api/restock', async (req, res) => {
  try {
    const {product_id, quantity} = req.body;
    await pool.execute(`CALL restock_product(?,?)`, [product_id, quantity]);
    res.json({success: true});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  CUSTOMERS
// ══════════════════════════════════════════════════════════
app.get('/api/customers', async (req, res) => {
  try {
    res.json(await db(`
      SELECT c.*,
             COUNT(DISTINCT s.session_id)  AS total_visits,
             COALESCE(SUM(b.final_amount), 0) AS lifetime_spend
      FROM Customer c
      LEFT JOIN Session s ON s.customer_id = c.customer_id
      LEFT JOIN Bill b    ON b.session_id  = s.session_id AND b.payment_status='paid'
      GROUP BY c.customer_id
      ORDER BY c.loyalty_pts DESC`));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/customers', async (req, res) => {
  try {
    const {full_name, phone, email, upi_id} = req.body;
    if(!full_name || !phone) return res.status(400).json({error:'full_name and phone are required'});
    const r = await db(`INSERT INTO Customer (full_name, phone, email, upi_id) VALUES (?,?,?,?)`,
                       [full_name, phone, email||null, upi_id||null]);
    res.json({success: true, customer_id: r.insertId});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  GUARDS
// ══════════════════════════════════════════════════════════
app.get('/api/guards', async (req, res) => {
  try {
    res.json(await db(`
      SELECT g.*, st.store_name,
             COUNT(ev.verification_id) AS total_verifications
      FROM Guard g
      JOIN Store st ON st.store_id = g.store_id
      LEFT JOIN Exit_Verification ev ON ev.guard_id = g.guard_id
      GROUP BY g.guard_id
      ORDER BY g.guard_id DESC`));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/guards', async (req, res) => {
  try {
    const {store_id, full_name, badge_no, shift} = req.body;
    if(!full_name || !badge_no || !store_id) return res.status(400).json({error:'store_id, full_name, badge_no required'});
    const r = await db(`INSERT INTO Guard (store_id, full_name, badge_no, shift) VALUES (?,?,?,?)`,
                       [store_id, full_name, badge_no, shift||'morning']);
    res.json({success: true, guard_id: r.insertId});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  BILLS
// ══════════════════════════════════════════════════════════
app.get('/api/bills', async (req, res) => {
  try {
    const {status, store_id} = req.query;
    let sql = `SELECT b.*, c.full_name AS customer_name, st.store_name, p.payment_mode
               FROM Bill b
               JOIN Session s  ON s.session_id  = b.session_id
               JOIN Customer c ON c.customer_id = s.customer_id
               JOIN Store st   ON st.store_id   = s.store_id
               LEFT JOIN Payment p ON p.bill_id = b.bill_id
               WHERE 1=1`;
    const params = [];
    if(status)   { sql += ` AND b.payment_status=?`; params.push(status); }
    if(store_id) { sql += ` AND s.store_id=?`;       params.push(store_id); }
    sql += ` ORDER BY b.generated_at DESC LIMIT 200`;
    res.json(await db(sql, params));
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  CATEGORIES
// ══════════════════════════════════════════════════════════
app.get('/api/categories', async (req, res) => {
  try { res.json(await db(`SELECT * FROM Category ORDER BY category_name`)); }
  catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  LIVE ACTIVITY
// ══════════════════════════════════════════════════════════
app.get('/api/activity', async (req, res) => {
  try {
    const sessions = await db(`
      SELECT s.session_id, c.full_name, c.phone, st.store_name, s.entry_time, s.session_status
      FROM Session s
      JOIN Customer c ON c.customer_id = s.customer_id
      JOIN Store st   ON st.store_id   = s.store_id
      WHERE s.session_status = 'active'
      ORDER BY s.entry_time DESC`);
    const verifications = await db(`
      SELECT ev.*, g.full_name AS guard_name, c.full_name AS customer_name, b.final_amount
      FROM Exit_Verification ev
      JOIN Guard g    ON g.guard_id   = ev.guard_id
      JOIN Bill b     ON b.bill_id    = ev.bill_id
      JOIN Session s  ON s.session_id = b.session_id
      JOIN Customer c ON c.customer_id = s.customer_id
      WHERE DATE(ev.verified_at) = CURDATE()
      ORDER BY ev.verified_at DESC LIMIT 30`);
    res.json({sessions, verifications});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
//  SQL CONSOLE (for professor demo — runs any query)
// ══════════════════════════════════════════════════════════
app.post('/api/query', async (req, res) => {
  try {
    const {sql} = req.body;
    if(!sql || !sql.trim()) return res.status(400).json({error: 'No SQL provided'});
    const [rows, fields] = await pool.execute(sql);
    res.json({
      rows:   Array.isArray(rows) ? rows : [{affected_rows: rows.affectedRows || 0}],
      fields: fields ? fields.map(f => f.name) : ['result']
    });
  } catch(e) { res.status(400).json({error: e.message}); }
});

// ══════════════════════════════════════════════════════════
app.listen(3001, () => {
  console.log('');
  console.log('  QuickCart API server running!');
  console.log('  URL: http://localhost:3001');
  console.log('  Test: http://localhost:3001/api/stats');
  console.log('');
});
