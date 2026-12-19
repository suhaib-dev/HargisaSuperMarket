const express = require("express");
const cors = require("cors");
const path = require("path");
const Database = require("better-sqlite3");

const app = express();
const db = new Database(process.env.DB_FILE || "market.db");
db.pragma("journal_mode = WAL");

// ---------- Shaxda database-ka ----------
db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, cat TEXT NOT NULL,
    price REAL NOT NULL, stock INTEGER NOT NULL, min_stock INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, phone TEXT NOT NULL, phone_key TEXT NOT NULL UNIQUE,
    email TEXT, area TEXT NOT NULL, plan TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    total REAL NOT NULL, items INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sale_items (
    sale_id INTEGER, product_id INTEGER, qty INTEGER, price REAL
  );
`);

// Alaab bilow ah (marka database-ku madhan yahay oo keliya)
if (db.prepare("SELECT COUNT(*) AS n FROM products").get().n === 0) {
  const add = db.prepare("INSERT INTO products (name, cat, price, stock, min_stock) VALUES (?,?,?,?,?)");
  [
    ["Bariis 5kg", "Cunto", 6.5, 40, 10], ["Sonkor 1kg", "Cunto", 1.2, 60, 15],
    ["Saliid 1L", "Cunto", 3.0, 8, 12],   ["Bur 2kg", "Cunto", 2.4, 35, 10],
    ["Baasto", "Cunto", 1.0, 50, 15],     ["Shaah", "Cabitaan", 2.2, 25, 8],
    ["Biyo 1.5L", "Cabitaan", 0.6, 120, 30], ["Caano 1L", "Caano", 1.5, 5, 10],
    ["Ukun (12)", "Caano", 2.8, 0, 6],    ["Muus 1kg", "Khudaar", 1.1, 30, 8],
    ["Yaanyo 1kg", "Khudaar", 1.4, 22, 8], ["Saabuun", "Nadiifin", 0.8, 45, 10],
  ].forEach((p) => add.run(...p));
}

// ---------- Middleware ----------
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "*" }));
app.use(express.json());

// Faylasha website-ka oo keliya ayaa la bandhigayaa (server.js iyo database-ka lama arki karo)
const publicFiles = ["index.html", "style.css", "script.js", "Hargeisa Supermarket Logo Banner.png"];
app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  let name;
  try { name = decodeURIComponent(req.path.slice(1)) || "index.html"; } catch { return next(); }
  if (publicFiles.includes(name)) return res.sendFile(path.join(__dirname, name));
  next();
});

const fail = (res, msg, code = 400) => res.status(code).json({ error: msg });
const formatCustomer = (c) => ({ ...c, id: "HSM-" + String(c.id).padStart(4, "0") });

// ---------- Alaabta ----------
app.get("/api/products", (req, res) => {
  res.json(db.prepare("SELECT id, name, cat, price, stock, min_stock AS min FROM products ORDER BY id").all());
});

// ---------- Macaamiisha ----------
app.get("/api/customers", (req, res) => {
  const rows = db.prepare("SELECT id, name, phone, email, area, plan FROM customers ORDER BY id").all();
  res.json(rows.map(formatCustomer));
});

app.post("/api/customers", (req, res) => {
  const { name = "", phone = "", email = "", area = "", plan = "Caadi" } = req.body;
  const key = String(phone).replace(/\D/g, "");

  if (name.trim().split(/\s+/).length < 2) return fail(res, "Fadlan geli magacaaga oo dhan.");
  if (key.length < 7) return fail(res, "Taleefanku waa inuu ahaadaa ugu yaraan 7 lambar.");
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail(res, "Email-ku sax ma aha.");
  if (!area) return fail(res, "Dooro xaafadda.");
  if (!["Caadi", "Dahab"].includes(plan)) return fail(res, "Nooca kaarka waa khalad.");

  try {
    const info = db
      .prepare("INSERT INTO customers (name, phone, phone_key, email, area, plan) VALUES (?,?,?,?,?,?)")
      .run(name.trim(), phone.trim(), key, email.trim(), area, plan);
    res.status(201).json(formatCustomer({ id: info.lastInsertRowid, name, phone, email, area, plan }));
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail(res, "Taleefankan hore ayaa loo diiwaangeliyey.");
    fail(res, "Khalad ayaa dhacay", 500);
  }
});

app.delete("/api/customers/:id", (req, res) => {
  const id = Number(String(req.params.id).replace(/\D/g, ""));
  db.prepare("DELETE FROM customers WHERE id = ?").run(id);
  res.json({ ok: true });
});

// ---------- Iibka (transaction: wax walba ama waxba) ----------
const sell = db.transaction((items) => {
  const getP = db.prepare("SELECT * FROM products WHERE id = ?");
  const setStock = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
  let total = 0, count = 0;
  const lines = items.map(({ id, qty }) => {
    const p = getP.get(id);
    if (!p) throw new Error("Alaab lama helin.");
    if (!Number.isInteger(qty) || qty < 1) throw new Error("Tirada waa khalad.");
    if (p.stock < qty) throw new Error(`${p.name}: haraygu kuma filna.`);
    total += p.price * qty;
    count += qty;
    return { p, qty };
  });
  const sale = db.prepare("INSERT INTO sales (total, items) VALUES (?,?)").run(total, count);
  const addLine = db.prepare("INSERT INTO sale_items VALUES (?,?,?,?)");
  lines.forEach(({ p, qty }) => {
    setStock.run(qty, p.id);
    addLine.run(sale.lastInsertRowid, p.id, qty, p.price);
  });
  return { id: sale.lastInsertRowid, total, items: count };
});

app.post("/api/sales", (req, res) => {
  const items = req.body.items;
  if (!Array.isArray(items) || !items.length) return fail(res, "Dambiishu waa madhan yahay.");
  try {
    res.status(201).json(sell(items));
  } catch (e) {
    fail(res, e.message);
  }
});

app.get("/api/summary", (req, res) => {
  res.json(
    db.prepare(`
      SELECT COALESCE(SUM(total),0) AS total, COUNT(*) AS transactions, COALESCE(SUM(items),0) AS items
      FROM sales WHERE date(created_at) = date('now')`).get()
  );
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server-ku wuu shaqeynayaa: http://localhost:${PORT}`));
