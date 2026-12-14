// ===== Setup =====
const { SUPABASE_URL, SUPABASE_KEY, WHATSAPP, CURRENCY, DELIVERY_FEE = 0, INSTAPAY_ADDRESS, INSTAPAY_LINK, COD_PAYMENTS = true, CARD_PAYMENTS } = window.CONFIG;
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let products = [];
const $ = (s) => document.querySelector(s);
const money = (n) => Number(n).toLocaleString("en-US") + " " + CURRENCY;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const title = (p) => esc([p.brand, p.name].filter(Boolean).join(" "));
const visual = (p) => p.image_url
  ? `<img src="${esc(p.image_url)}" alt="${title(p)}" loading="lazy">`
  : `<div class="ph">${title(p)}</div>`;
const dots = (n) => n ? `<span class="dots" title="Strength ${n}/5">${[1,2,3,4,5].map(i => `<i class="${i <= n ? "f" : ""}"></i>`).join("")}</span>` : "";
const CATS = { pouch: "Pouches", bundle: "Bundles", accessory: "Accessories" };

// ===== Age gate =====
if (!store.get("age-ok", false)) $("#gate").hidden = false;
$("#gateYes").onclick = () => { store.set("age-ok", true); $("#gate").hidden = true; };
$("#gateNo").onclick = () => { $("#gateDenied").hidden = false; };

// ===== Load products from Supabase =====
async function load() {
  const { data, error } = await db.from("products").select("*").eq("active", true).order("sort").order("created_at");
  if (error) {
    $("#grid").innerHTML = `<p class="notice">The shop is updating. Order directly on <a href="https://wa.me/${WHATSAPP}" style="text-decoration:underline">WhatsApp</a>.</p>`;
    return;
  }
  products = data;
  // Hero: first pouch (lowest "Order on page", i.e. SWAG) sits in the middle, in front, at full opacity
  const [main, ...side] = products.filter(p => p.image_url && p.category === "pouch").slice(0, 3);
  $("#heroArt").innerHTML = side.map(p => `<img src="${esc(p.image_url)}" alt="">`).join("")
    + (main ? `<div class="hero__main"><img src="${esc(main.image_url)}" alt=""></div>` : "");
  renderFilters(); renderGrid(); renderCart();
}

// ===== Filters (All / brand / Bundles / Accessories) =====
let filter = "All";
function filterList() {
  const brands = [...new Set(products.filter(p => p.category === "pouch" && p.brand).map(p => p.brand))];
  const extra = ["bundle", "accessory"].filter(c => products.some(p => p.category === c)).map(c => CATS[c]);
  return ["All", ...brands, ...extra];
}
function renderFilters() {
  $("#filters").innerHTML = filterList().map(b => `<button class="${b === filter ? "on" : ""}" data-b="${esc(b)}">${esc(b)}</button>`).join("");
}
$("#filters").onclick = (e) => { const b = e.target.dataset.b; if (b) { filter = b; renderFilters(); renderGrid(); } };
const matches = (p) => filter === "All" || p.brand === filter && p.category === "pouch" || CATS[p.category] === filter;

function tagFor(p) {
  if (!p.in_stock) return `<span class="tag tag--out">Sold out</span>`;
  if (p.badge) return `<span class="tag ${p.old_price ? "tag--offer" : ""}">${esc(p.badge)}</span>`;
  if (p.old_price) return `<span class="tag tag--offer">Sale</span>`;
  return "";
}
const priceHTML = (p) => `${money(p.price)}${p.old_price ? `<s>${money(p.old_price)}</s>` : ""}`;

function renderGrid() {
  const list = products.filter(matches);
  $("#grid").innerHTML = list.length ? list.map(p => `
    <article class="card">
      <div class="card__img" data-open="${p.id}">${tagFor(p)}${visual(p)}</div>
      <div class="card__body">
        <span class="card__brand">${esc(p.brand || CATS[p.category])}</span>
        <h3 class="card__name" data-open="${p.id}">${esc(p.name)}</h3>
        <div class="card__meta"><span>${esc(p.strength || p.flavour)}</span>${dots(p.level)}</div>
        <div class="card__foot">
          <span class="price">${priceHTML(p)}</span>
        </div>
        <div class="card__actions">
          ${p.in_stock
            ? `<button class="btn btn--line add" data-add="${p.id}">Add to cart</button><button class="btn btn--dark add" data-buy="${p.id}">Buy now</button>`
            : `<button class="btn btn--dark add" disabled>Sold out</button>`}
        </div>
      </div>
    </article>`).join("") : `<p class="notice">Nothing here yet.</p>`;
}
$("#grid").onclick = (e) => {
  const add = e.target.closest("[data-add]"), buy = e.target.closest("[data-buy]"), open = e.target.closest("[data-open]");
  if (buy) buyNow(buy.dataset.buy, 1);
  else if (add) addToCart(add.dataset.add, 1);
  else if (open) openProduct(open.dataset.open);
};

// ===== Product dialog =====
function openProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  let q = 1;
  const spec = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : "";
  $("#modalBody").innerHTML = `
    <button class="x" data-close aria-label="Close">×</button>
    <div class="modal__img">${visual(p)}</div>
    <div class="modal__info">
      <span class="card__brand">${esc(p.brand || CATS[p.category])}</span>
      <h2>${esc(p.name)}</h2>
      <span class="price">${priceHTML(p)}</span>
      <p class="muted">${esc(p.description)}</p>
      <dl class="specs">
        ${spec("Flavour", esc(p.flavour))}${spec("Strength", dots(p.level))}${spec("Nicotine", esc(p.strength))}
        ${spec("Format", esc(p.format))}${spec("Pouches", p.pouches ? p.pouches + " per tin" : "")}
      </dl>
      <div class="row">
        <div class="qty"><button id="mMinus">−</button><span id="mQ">1</span><button id="mPlus">+</button></div>
        <button class="btn btn--line" id="mAdd" ${p.in_stock ? "" : "disabled"}>${p.in_stock ? "Add to cart" : "Sold out"}</button>
        ${p.in_stock ? `<button class="btn btn--dark" id="mBuy">Buy now</button>` : ""}
      </div>
    </div>`;
  $("#modal").hidden = false;
  $("#mMinus").onclick = () => { q = Math.max(1, q - 1); $("#mQ").textContent = q; };
  $("#mPlus").onclick = () => { q = Math.min(20, q + 1); $("#mQ").textContent = q; };
  $("#mAdd").onclick = () => { addToCart(p.id, q); $("#modal").hidden = true; };
  if ($("#mBuy")) $("#mBuy").onclick = () => { $("#modal").hidden = true; buyNow(p.id, q); };
}
$("#modal").onclick = (e) => { if (e.target.closest("[data-close]")) $("#modal").hidden = true; };

// ===== Cart =====
let cart = store.get("cart", {});
const saveCart = () => { store.set("cart", cart); renderCart(); };
function addToCart(id, n, quiet) { cart[id] = Math.min(20, (cart[id] || 0) + n); saveCart(); if (!quiet) toast("Added to cart"); }
// Buy now: add the item and jump straight to the checkout form
function buyNow(id, n) {
  addToCart(id, n, true);
  openDrawer();
  $("#checkout").scrollIntoView({ block: "start" });
  setTimeout(() => $("#checkout [name=name]").focus({ preventScroll: true }), 300);
}
const cartLines = () => Object.entries(cart)
  .map(([id, q]) => ({ p: products.find(x => x.id === id), q }))
  .filter(l => l.p && l.p.in_stock && l.q > 0);
function renderCart() {
  const lines = cartLines();
  $("#cartCount").textContent = lines.reduce((s, l) => s + l.q, 0);
  const sub = lines.reduce((s, l) => s + l.q * l.p.price, 0);
  $("#cartGrand").textContent = money(lines.length ? sub + DELIVERY_FEE : 0);
  $("#cartItems").innerHTML = lines.length ? lines.map(({ p, q }) => `
    <div class="line">
      ${visual(p)}
      <div><h4>${title(p)}</h4><small>${money(p.price)}</small></div>
      <div class="qty"><button data-dec="${p.id}">−</button><span>${q}</span><button data-inc="${p.id}">+</button></div>
    </div>`).join("") : `<p class="empty">Your cart is empty.</p>`;
  $("#checkout").querySelector("button").disabled = !lines.length;
}
$("#cartItems").onclick = (e) => {
  const inc = e.target.dataset.inc, dec = e.target.dataset.dec;
  if (inc) cart[inc] = Math.min(20, cart[inc] + 1);
  if (dec) { cart[dec]--; if (cart[dec] <= 0) delete cart[dec]; }
  if (inc || dec) saveCart();
};
const drawer = $("#drawer");
const closeDrawer = () => { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); };
function openDrawer() { drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); }
$("#cartOpen").onclick = openDrawer;
drawer.onclick = (e) => { if (e.target.closest("[data-close-cart]")) closeDrawer(); };

// ===== Checkout: Cash on delivery / InstaPay / Card =====
// Payment options switched off in config.js show as "Coming soon."
const comingSoon = (id) => { const c = $(id); c.classList.add("off"); c.querySelector("input").disabled = true; c.querySelector("small").textContent = "Coming soon."; };
if (!CARD_PAYMENTS) comingSoon("#payCard");
if (!COD_PAYMENTS) comingSoon("#payCod");
const makeRef = () => "SE-" + Math.random().toString(36).slice(2, 8).toUpperCase();

$("#checkout").onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target, f = Object.fromEntries(new FormData(form));
  const lines = cartLines();
  if (!lines.length) return;
  const subtotal = lines.reduce((s, l) => s + l.q * l.p.price, 0);
  const total = subtotal + DELIVERY_FEE;
  const items = lines.map(l => ({ id: l.p.id, name: [l.p.brand, l.p.name].filter(Boolean).join(" "), qty: l.q, price: l.p.price }));
  const ref = makeRef();
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true; btn.textContent = "Placing order…";

  const { error } = await db.from("orders").insert({
    ref, customer_name: f.name, phone: f.phone, area: f.area, address: f.address, notes: f.notes || "",
    items, subtotal, delivery_fee: DELIVERY_FEE, total, payment_method: f.payment
  });
  btn.disabled = false; btn.textContent = "Place order";
  if (error) { toast("Couldn't place the order. Please try again."); return; }

  cart = {}; saveCart(); form.reset();
  showResult(f.payment, ref, total);
};

function showResult(method, ref, total) {
  const waText = encodeURIComponent(`InstaPay payment for order ${ref} — ${money(total)}. Screenshot attached.`);
  const body = method === "instapay" ? `
    <p class="eyebrow">Order ${ref}</p>
    <h3>Complete your InstaPay transfer</h3>
    <div class="ipa">
      <div><small>Amount</small><strong>${money(total)}</strong></div>
      <div><small>Send to</small><strong id="ipa">${esc(INSTAPAY_ADDRESS)}</strong><button class="link" id="copyIpa" type="button">Copy</button></div>
      <div><small>Reference</small><strong>${ref}</strong></div>
    </div>
    <ol class="steps">
      <li>Tap <strong>Pay with InstaPay</strong> (or open the InstaPay app) and send <strong>${money(total)}</strong> to the address above.</li>
      <li>Take a screenshot of the successful transfer.</li>
      <li>Send it to us on WhatsApp. We ship once we see it.</li>
    </ol>
    ${INSTAPAY_LINK ? `<a class="btn btn--line btn--full" target="_blank" rel="noopener" href="${esc(INSTAPAY_LINK)}">Pay with InstaPay</a>` : ""}
    <a class="btn btn--dark btn--full" target="_blank" rel="noopener" href="https://wa.me/${WHATSAPP}?text=${waText}">Send screenshot on WhatsApp</a>` : `
    <p class="eyebrow">Order ${ref}</p>
    <h3>Order received.</h3>
    <p class="muted">We'll call you on your phone to confirm, then ship. Pay <strong>${money(total)}</strong> in cash when it arrives.</p>`;
  $("#checkout").hidden = true; $("#cartItems").hidden = true;
  $("#result").innerHTML = body + `<button class="btn btn--line btn--full" type="button" id="resultDone">Back to shop</button>`;
  $("#result").hidden = false;
  const copy = $("#copyIpa");
  if (copy) copy.onclick = () => navigator.clipboard?.writeText(INSTAPAY_ADDRESS).then(() => toast("Copied"));
  $("#resultDone").onclick = () => { $("#result").hidden = true; $("#checkout").hidden = false; $("#cartItems").hidden = false; closeDrawer(); };
}

$("#waFooter").href = `https://wa.me/${WHATSAPP}`;
function toast(t) {
  const el = $("#toast"); el.textContent = t; el.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2200);
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("#modal").hidden = true; closeDrawer(); } });

// ===== How-to video: plays when visible, chapter buttons jump to steps =====
const vid = $("#howVideo"), chaps = [...document.querySelectorAll("#chapters button")];
if (vid) {
  new IntersectionObserver(([e]) => { e.isIntersecting ? vid.play().catch(() => {}) : vid.pause(); }, { threshold: 0.4 }).observe(vid);
  chaps.forEach(b => b.onclick = () => { vid.currentTime = Number(b.dataset.t); vid.play().catch(() => {}); });
  vid.onclick = () => vid.paused ? vid.play() : vid.pause();
  vid.ontimeupdate = () => {
    const t = vid.currentTime;
    chaps.forEach((b, i) => { const next = chaps[i + 1] ? Number(chaps[i + 1].dataset.t) : 14.5; b.classList.toggle("on", t >= Number(b.dataset.t) && t < next); });
  };
}

// ===== Under construction (switched in admin.html) =====
// Visitors see the construction page; a logged-in admin sees the shop with a banner.
async function start() {
  const done = () => document.documentElement.classList.remove("checking");
  const failsafe = setTimeout(done, 4000);   // never leave the page blank
  try {
    const { data } = await db.from("settings").select("under_construction").eq("id", 1).maybeSingle();
    if (data?.under_construction) {
      const { data: s } = await db.auth.getSession();
      const admin = s.session ? (await db.rpc("is_admin")).data === true : false;
      if (admin) $("#adminNote").hidden = false;
      else {
        $("#ucWhatsapp").href = `https://wa.me/${WHATSAPP}`;
        $("#construction").hidden = false; document.documentElement.classList.add("uc-on");
        clearTimeout(failsafe); done();
        return;
      }
    }
  } catch {}
  clearTimeout(failsafe); done();
  load();
}
start();
