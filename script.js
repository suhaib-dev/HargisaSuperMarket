// ---------- 0. Backend ama Local ----------
// "" = server isku meel (local/Render). Haddii server-ku jirin (GitHub Pages), wuxuu ku wareegayaa Local mode.
const API_BASE = "";
let mode = "server";

// ---------- 1. Xogta ----------
let products = [];
let customers = [];
let sales = { total: 0, transactions: 0, items: 0 };
let cart = [];
const DAILY_TARGET = 500;

const SEED = [
  { id: 1,  name: "Bariis 5kg", cat: "Cunto",    price: 6.5, stock: 40,  min: 10 },
  { id: 2,  name: "Sonkor 1kg", cat: "Cunto",    price: 1.2, stock: 60,  min: 15 },
  { id: 3,  name: "Saliid 1L",  cat: "Cunto",    price: 3.0, stock: 8,   min: 12 },
  { id: 4,  name: "Bur 2kg",    cat: "Cunto",    price: 2.4, stock: 35,  min: 10 },
  { id: 5,  name: "Baasto",     cat: "Cunto",    price: 1.0, stock: 50,  min: 15 },
  { id: 6,  name: "Shaah",      cat: "Cabitaan", price: 2.2, stock: 25,  min: 8  },
  { id: 7,  name: "Biyo 1.5L",  cat: "Cabitaan", price: 0.6, stock: 120, min: 30 },
  { id: 8,  name: "Caano 1L",   cat: "Caano",    price: 1.5, stock: 5,   min: 10 },
  { id: 9,  name: "Ukun (12)",  cat: "Caano",    price: 2.8, stock: 0,   min: 6  },
  { id: 10, name: "Muus 1kg",   cat: "Khudaar",  price: 1.1, stock: 30,  min: 8  },
  { id: 11, name: "Yaanyo 1kg", cat: "Khudaar",  price: 1.4, stock: 22,  min: 8  },
  { id: 12, name: "Saabuun",    cat: "Nadiifin", price: 0.8, stock: 45,  min: 10 },
];

// ---------- 2. Gacmo-qabyo ----------
const $ = (sel) => document.querySelector(sel);
const money = (n) => "$" + Number(n).toFixed(2);
const findProduct = (id) => products.find((p) => p.id === id);
const matches = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase());
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("show"), 2600);
}

function stockBadge(p) {
  if (p.stock === 0) return `<span class="badge out">Waa dhamaaday</span>`;
  if (p.stock <= p.min) return `<span class="badge low">${p.stock}</span>`;
  return `<span class="badge">${p.stock}</span>`;
}

// ---------- 3. Keydinta Local (marka backend-ku jirin) ----------
const store = {
  get(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem("hsm-" + key)); return v ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("hsm-" + key, JSON.stringify(value)); } catch {}
  },
};

function localApi(path, options = {}) {
  const method = options.method || "GET";
  const body = options.body || {};
  const fail = (m) => { throw new Error(m); };

  const prods = store.get("products", SEED);
  const custs = store.get("customers", []);
  const sold  = store.get("sales", []);

  if (path === "/api/products") return prods;

  if (path === "/api/summary") {
    const today = new Date().toDateString();
    return sold.filter((s) => s.day === today).reduce(
      (a, s) => ({ total: a.total + s.total, transactions: a.transactions + 1, items: a.items + s.items }),
      { total: 0, transactions: 0, items: 0 }
    );
  }

  if (path === "/api/customers" && method === "GET") return custs;

  if (path === "/api/customers" && method === "POST") {
    const { name = "", phone = "", email = "", area = "", plan = "Caadi" } = body;
    const key = String(phone).replace(/\D/g, "");
    if (name.trim().split(/\s+/).length < 2) fail("Fadlan geli magacaaga oo dhan.");
    if (key.length < 7) fail("Taleefanku waa inuu ahaadaa ugu yaraan 7 lambar.");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) fail("Email-ku sax ma aha.");
    if (!area) fail("Dooro xaafadda.");
    if (custs.some((c) => c.phone.replace(/\D/g, "") === key)) fail("Taleefankan hore ayaa loo diiwaangeliyey.");

    const seq = store.get("seq", 0) + 1;
    store.set("seq", seq);
    const c = { id: "HSM-" + String(seq).padStart(4, "0"), name: name.trim(), phone: phone.trim(), email: email.trim(), area, plan };
    custs.push(c);
    store.set("customers", custs);
    return c;
  }

  if (path.startsWith("/api/customers/") && method === "DELETE") {
    const id = path.split("/").pop();
    store.set("customers", custs.filter((c) => c.id !== id));
    return { ok: true };
  }

  if (path === "/api/sales" && method === "POST") {
    const items = body.items;
    if (!Array.isArray(items) || !items.length) fail("Dambiishu waa madhan yahay.");
    let total = 0, count = 0;
    items.forEach(({ id, qty }) => {
      const p = prods.find((x) => x.id === id);
      if (!p) fail("Alaab lama helin.");
      if (p.stock < qty) fail(`${p.name}: haraygu kuma filna.`);
      total += p.price * qty;
      count += qty;
    });
    items.forEach(({ id, qty }) => { prods.find((x) => x.id === id).stock -= qty; });
    sold.push({ total, items: count, day: new Date().toDateString() });
    store.set("products", prods);
    store.set("sales", sold);
    return { total, items: count };
  }

  fail("Waddadan lama aqoon.");
}

// ---------- 4. api(): server haddii uu jiro, haddii kale local ----------
async function api(path, options = {}) {
  if (mode === "local") return localApi(path, options);

  let res;
  try {
    res = await fetch(API_BASE + path, {
      method: options.method || "GET",
      headers: { "Content-Type": "application/json" },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    const e = new Error("Server-ka lama gaadhi karo"); e.offline = true; throw e;
  }

  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  if (!isJson) { const e = new Error("Backend ma jiro"); e.offline = true; throw e; }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Khalad ayaa dhacay");
  return data;
}

// ---------- 5. Theme (dark / light) ----------
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = $("#theme-btn");
  if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
  try { localStorage.setItem("hsm-theme", theme); } catch {}
}
{
  let saved = null;
  try { saved = localStorage.getItem("hsm-theme"); } catch {}
  setTheme(saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  const btn = $("#theme-btn");
  if (btn) btn.addEventListener("click", () =>
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
}

// ---------- 6. Salaanta ----------
function renderHeader() {
  const h = new Date().getHours();
  const hello = h < 12 ? "Subax wanaagsan" : h < 18 ? "Galab wanaagsan" : "Fiid wanaagsan";
  $("#greeting").textContent = `${hello}, Hargeisa Super-market`;
}

// ---------- 7. Dashboard ----------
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

// ---------- 8. POS ----------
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

// ---------- 9. Alaabta ----------
function renderProducts(filter = "") {
  $("#product-table").innerHTML = products
    .filter((p) => matches(p.name + " " + p.cat, filter))
    .map((p) => `<tr><td>${escapeHtml(p.name)}</td><td>${p.cat}</td><td>${money(p.price)}</td><td>${stockBadge(p)}</td></tr>`)
    .join("");
}

// ---------- 10. Macaamiisha ----------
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
  const form = e.target;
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
    form.reset();
    toast(`Waad guuleysatay! Lambarka kaarkaaga: ${c.id}`);
    await load();
    showView("customers");
  } catch (err) {
    error.textContent = err.message;
  }
}

// ---------- 11. Bogagga ----------
function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  document.querySelectorAll(".nav-link, .bn-link").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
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

async function fetchAll() {
  return Promise.all([api("/api/products"), api("/api/customers"), api("/api/summary")]);
}

async function load() {
  try {
    [products, customers, sales] = await fetchAll();
  } catch (e) {
    if (!e.offline) return toast(e.message);
    mode = "local"; // backend ma jiro -> isticmaal browser-ka
    [products, customers, sales] = await fetchAll();
  }
  refresh();
}

// ---------- 12. Dhacdooyinka ----------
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

// ---------- 13. Bilow ----------
renderHeader();
load();
// ===== KORDHIN: qaybaha, lacag bixinta, rasiidka =====
let category = "Dhammaan";

const chips = document.createElement("div");
chips.className = "cats";
$("#view-pos .pos").before(chips);

renderPos = function (filter = "") {
  const cats = ["Dhammaan", ...new Set(products.map((p) => p.cat))];
  chips.innerHTML = cats.map((c) =>
    `<button type="button" aria-pressed="${c === category}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");

  const list = products.filter((p) =>
    (category === "Dhammaan" || p.cat === category) && matches(p.name + " " + p.cat, filter));
  $("#pos-grid").innerHTML = list.map((p) => `
    <button class="product" data-id="${p.id}" ${p.stock === 0 ? "disabled" : ""}>
      <strong>${escapeHtml(p.name)}</strong>
      <span>${p.stock === 0 ? "Waa dhamaaday" : `Haray ${p.stock}`}</span>
      <span class="price">${money(p.price)}</span>
    </button>`).join("") || `<p class="empty">Alaab lama helin.</p>`;
};

chips.addEventListener("click", (e) => {
  if (!e.target.dataset.cat) return;
  category = e.target.dataset.cat;
  renderPos($("#search").value);
});

// ---------- Habka lacag bixinta ----------
$("#checkout").insertAdjacentHTML("beforebegin", `
  <fieldset class="pay"><legend>Habka lacag bixinta</legend>
    ${["Caddaan", "ZAAD", "e-Dahab"].map((m, i) =>
      `<label class="radio"><input type="radio" name="pay" value="${m}" ${i ? "" : "checked"}> ${m}</label>`).join("")}
  </fieldset>`);

// ---------- Rasiidka ----------
const receipt = document.createElement("dialog");
receipt.id = "receipt";
document.body.append(receipt);

function showReceipt(lines, total, method) {
  receipt.innerHTML = `
    <h2>Hargeisa Super-market</h2>
    <p>Laanta Hargeisa Dhexe<br>${new Date().toLocaleString("en-GB")}</p>
    <table>${lines.map((l) =>
      `<tr><td>${l.qty} × ${escapeHtml(l.name)}</td><td>${money(l.price * l.qty)}</td></tr>`).join("")}
      <tr class="sum"><td>Wadarta</td><td>${money(total)}</td></tr></table>
    <p>Lacagta: ${method}<br>Mahadsanid!</p>
    <div class="receipt-actions">
      <button class="btn" onclick="window.print()">Daabac</button>
      <button class="btn ghost" onclick="this.closest('dialog').close()">Xidh</button>
    </div>`;
  receipt.showModal();
}

// Badhanka cusub wuxuu beddelayaa kii hore (si aan laba jeer loo iibin)
const payBtn = $("#checkout").cloneNode(true);
$("#checkout").replaceWith(payBtn);
payBtn.addEventListener("click", async () => {
  if (!cart.length) return toast("Dooro alaab marka hore");
  const lines = cart.map((l) => ({ ...findProduct(l.id), qty: l.qty }));
  const method = document.querySelector('input[name="pay"]:checked').value;
  payBtn.disabled = true;
  try {
    const sale = await api("/api/sales", { method: "POST", body: { items: cart } });
    cart = [];
    await load();
    showReceipt(lines, sale.total, method);
  } catch (e) {
    toast(e.message);
  } finally {
    payBtn.disabled = false;
  }
});

if (products.length) refresh();
