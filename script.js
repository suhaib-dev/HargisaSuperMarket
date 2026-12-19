// ---------- 0. Meesha backend-ku ku jiro ----------
// Haddii bogga iyo server-ka ay isku meel yihiin (local ama Render): ka dhig ""
// Haddii bogga GitHub Pages ku jiro: ku qor URL-ka Render, tusaale "https://hargeisa-market.onrender.com"
const API_BASE = "";

// ---------- 1. Xogta ----------
let products = [];
let customers = [];
let sales = { total: 0, transactions: 0, items: 0 };
let cart = [];
const DAILY_TARGET = 500;

// ---------- 2. Gacmo-qabyo ----------
const $ = (sel) => document.querySelector(sel);
const money = (n) => "$" + Number(n).toFixed(2);
const findProduct = (id) => products.find((p) => p.id === id);
const matches = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase());
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("show"), 2600);
}

async function api(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Khalad ayaa dhacay");
  return data;
}

function stockBadge(p) {
  if (p.stock === 0) return `<span class="badge out">Waa dhamaaday</span>`;
  if (p.stock <= p.min) return `<span class="badge low">${p.stock}</span>`;
  return `<span class="badge">${p.stock}</span>`;
}

// ---------- 3. Theme (dark / light) ----------
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("#theme-btn").textContent = theme === "dark" ? "☀️" : "🌙";
  try { localStorage.setItem("hsm-theme", theme); } catch {}
}
$("#theme-btn").addEventListener("click", () =>
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")
);
setTheme(document.documentElement.dataset.theme || "light");

// ---------- 4. Salaanta ----------
function renderHeader() {
  const h = new Date().getHours();
  const hello = h < 12 ? "Subax wanaagsan" : h < 18 ? "Galab wanaagsan" : "Fiid wanaagsan";
  $("#greeting").textContent = `${hello}, Hargeisa Super-market`;
}

// ---------- 5. Dashboard ----------
function renderStats() {
  const low = products.filter((p) => p.stock > 0 && p.stock <= p.min).length;
  const out = products.filter((p) => p.stock === 0).length;
  const avg = sales.transactions ? sales.total / sales.transactions : 0;
  const gold = customers.filter((c) => c.plan === "Dahab").length;
  const stockValue = products.reduce((s, p) => s + p.price * p.stock, 0);
  const pct = (a, b) => Math.min(100, b ? (a / b) * 100 : 0);

  $("#hero-stats").innerHTML = `
    <div><strong>${sales.transactions}</strong><span>Dambiilo</span></div>
    <div><strong>${customers.length}</strong><span>Macaamiil</span></div>
    <div><strong class="hl">${money(sales.total)}</strong><span>La ururiyey</span></div>`;

  const cards = [
    { t: "orange", icon: "💵", tag: "Maanta", label: "Iibka maanta", value: money(sales.total), foot: `Bartilmaameedka ${money(DAILY_TARGET)}`, pct: pct(sales.total, DAILY_TARGET) },
    { t: "teal", icon: "🧾", tag: "Dambiil", label: "Dambiilo la bixiyey", value: sales.transactions, foot: `Celcelis ${money(avg)}`, pct: pct(sales.transactions, 50) },
    { t: "green", icon: "👥", tag: "Kaadh", label: "Macaamiil diiwaangashan", value: customers.length, foot: `Kaarka Dahab: ${gold}`, pct: pct(gold, customers.length) },
    { t: "blue", icon: "🛒", tag: "Iib", label: "Alaab la iibiyey", value: sales.items, foot: "Tirada xabbadood", pct: pct(sales.items, 200) },
    { t: "amber", icon: "⚠️", tag: "Digniin", label: "Alaab sii dhammaanaysa", value: low, foot: "Dib u dalbo hadda", pct: pct(low, products.length) },
    { t: "red", icon: "⛔", tag: "Dhamaatay", label: "Alaab dhamaatay", value: out, foot: "Iibka lagama heli karo", pct: pct(out, products.length) },
    { t: "purple", icon: "📦", tag: "Noocyo", label: "Noocyada alaabta", value: products.length, foot: "Alaab kasta hal nooc", pct: 100 },
    { t: "rose", icon: "🏷️", tag: "Bakhaar", label: "Qiimaha bakhaarka", value: money(stockValue), foot: "Wadarta alaabta jirta", pct: 100 },
  ];

  $("#stats").innerHTML = cards.map((c) => `
    <div class="stat t-${c.t}">
      <span class="icon">${c.icon}</span><span class="tag">${c.tag}</span>
      <span class="value">${c.value}</span><span class="label">${c.label}</span>
      <span class="foot">${c.foot}</span>
      <div class="bar"><i style="width:${c.pct}%"></i></div>
    </div>`).join("");

  const rows = products.filter((p) => p.stock <= p.min);
  $("#low-stock").innerHTML = rows.length
    ? rows.map((p) => `<tr><td>${escapeHtml(p.name)}</td><td>${p.cat}</td><td>${stockBadge(p)}</td><td>${p.min}</td></tr>`).join("")
    : `<tr><td colspan="4" class="empty">Alaab oo dhan way ku filan tahay.</td></tr>`;
}

// ---------- 6. POS ----------
function renderPos(filter = "") {
  const list = products.filter((p) => matches(p.name + " " + p.cat, filter));
  $("#pos-grid").innerHTML = list.map((p) => `
    <button class="product" data-id="${p.id}" ${p.stock === 0 ? "disabled" : ""}>
      <strong>${escapeHtml(p.name)}</strong>
      <span>${p.cat} · haray ${p.stock}</span>
      <span class="price">${money(p.price)}</span>
    </button>`).join("") || `<p class="empty">Alaab lama helin.</p>`;
}

function addToCart(id) {
  const p = findProduct(id);
  const line = cart.find((l) => l.id === id);
  if ((line ? line.qty : 0) >= p.stock) return toast(`${p.name}: haraygu waa dhamaaday`);
  line ? line.qty++ : cart.push({ id, qty: 1 });
  renderCart();
}

function changeQty(id, delta) {
  const line = cart.find((l) => l.id === id);
  if (!line) return;
  if (delta > 0) return addToCart(id);
  line.qty--;
  if (line.qty === 0) cart = cart.filter((l) => l.id !== id);
  renderCart();
}

function renderCart() {
  $("#cart-items").innerHTML = cart.length
    ? cart.map((l) => {
        const p = findProduct(l.id);
        return `<li>
          <span>${escapeHtml(p.name)}<br><small>${money(p.price * l.qty)}</small></span>
          <span class="qty">
            <button data-minus="${l.id}" aria-label="Dhimi">−</button>
            <span>${l.qty}</span>
            <button data-plus="${l.id}" aria-label="Kordhi">+</button>
          </span>
        </li>`;
      }).join("")
    : `<li class="empty">Dambiishu waa madhan yahay. Dooro alaab.</li>`;
  $("#cart-total").textContent = money(cart.reduce((s, l) => s + findProduct(l.id).price * l.qty, 0));
}

async function checkout() {
  if (!cart.length) return toast("Dooro alaab marka hore");
  try {
    const sale = await api("/api/sales", { method: "POST", body: { items: cart } });
    cart = [];
    toast(`Lacagta waa la bixiyey: ${money(sale.total)}`);
    await load();
  } catch (e) {
    toast(e.message);
  }
}

// ---------- 7. Alaabta ----------
function renderProducts(filter = "") {
  $("#product-table").innerHTML = products
    .filter((p) => matches(p.name + " " + p.cat, filter))
    .map((p) => `<tr><td>${escapeHtml(p.name)}</td><td>${p.cat}</td><td>${money(p.price)}</td><td>${stockBadge(p)}</td></tr>`)
    .join("");
}

// ---------- 8. Macaamiisha ----------
function renderCustomers(filter = "") {
  const list = customers.filter((c) => matches(`${c.id} ${c.name} ${c.phone} ${c.area}`, filter));
  $("#customer-table").innerHTML = list.length
    ? list.map((c) => `
        <tr>
          <td>${c.id}</td><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.phone)}</td>
          <td>${escapeHtml(c.area)}</td>
          <td><span class="badge ${c.plan === "Dahab" ? "gold" : ""}">${c.plan}</span></td>
          <td><button class="del" data-del="${c.id}">Tir</button></td>
        </tr>`).join("")
    : `<tr><td colspan="6" class="empty">Wali macmiil lama diiwaangelin.</td></tr>`;
}

async function registerCustomer(e) {
  e.preventDefault();
  const error = $("#r-error");
  error.textContent = "";
  try {
    const c = await api("/api/customers", {
      method: "POST",
      body: {
        name: $("#r-name").value,
        phone: $("#r-phone").value,
        email: $("#r-email").value,
        area: $("#r-area").value,
        plan: document.querySelector('input[name="r-plan"]:checked').value,
      },
    });
    e.target.reset();
    toast(`Waad guuleysatay! Lambarka kaarkaaga: ${c.id}`);
    await load();
    showView("customers");
  } catch (err) {
    error.textContent = err.message;
  }
}

// ---------- 9. Bogagga & xogta ----------
function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  document.querySelectorAll(".nav-link").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  document.body.classList.remove("menu-open");
  window.scrollTo({ top: 0 });
}

function refresh() {
  const q = $("#search").value;
  renderStats();
  renderPos(q);
  renderProducts(q);
  renderCustomers(q);
  renderCart();
}

async function load() {
  try {
    [products, customers, sales] = await Promise.all([
      api("/api/products"), api("/api/customers"), api("/api/summary"),
    ]);
    refresh();
  } catch (e) {
    toast("Server-ka lama gaadhi karo. Isku day mar kale.");
  }
}

// ---------- 10. Dhacdooyinka ----------
document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
$("#menu-btn").addEventListener("click", () => document.body.classList.toggle("menu-open"));
$("#overlay").addEventListener("click", () => document.body.classList.remove("menu-open"));

$("#pos-grid").addEventListener("click", (e) => {
  const btn = e.target.closest(".product");
  if (btn) addToCart(Number(btn.dataset.id));
});
$("#cart-items").addEventListener("click", (e) => {
  if (e.target.dataset.plus) changeQty(Number(e.target.dataset.plus), 1);
  if (e.target.dataset.minus) changeQty(Number(e.target.dataset.minus), -1);
});
$("#customer-table").addEventListener("click", async (e) => {
  const id = e.target.dataset.del;
  if (id && confirm(`Ma hubtaa inaad tirto ${id}?`)) {
    try { await api(`/api/customers/${id}`, { method: "DELETE" }); await load(); }
    catch (err) { toast(err.message); }
  }
});

$("#checkout").addEventListener("click", checkout);
$("#clear-cart").addEventListener("click", () => { cart = []; renderCart(); });
$("#register-form").addEventListener("submit", registerCustomer);
$("#search").addEventListener("input", (e) => {
  renderPos(e.target.value);
  renderProducts(e.target.value);
  renderCustomers(e.target.value);
});

// ---------- 11. Bilow ----------
renderHeader();
load();
