const { SUPABASE_URL, SUPABASE_KEY, CURRENCY } = window.CONFIG;
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => Number(n).toLocaleString("en-US") + " " + CURRENCY;
let products = [];

function toast(t) {
  const el = $("#toast"); el.textContent = t; el.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2200);
}

// ===== Login =====
async function start() {
  const { data } = await db.auth.getSession();
  const loggedIn = !!data.session;
  $("#login").hidden = loggedIn;
  $("#panel").hidden = !loggedIn;
  $("#logout").hidden = !loggedIn;
  if (loggedIn) { loadSettings(); loadProducts(); loadOrders(); }
}
$("#login").onsubmit = async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const { error } = await db.auth.signInWithPassword({ email: f.email, password: f.password });
  $("#loginErr").textContent = error ? error.message : "";
  if (!error) start();
};
$("#logout").onclick = async () => { await db.auth.signOut(); start(); };

// ===== Under construction switch =====
const UC_TEXT = {
  true: "ON: visitors see the construction page. Products are hidden and nobody can order. You still see the shop while logged in.",
  false: "OFF: the shop is open to everyone."
};
async function loadSettings() {
  const { data, error } = await db.from("settings").select("under_construction").eq("id", 1).maybeSingle();
  if (error || !data) { $("#ucText").textContent = "Run under-construction.sql in Supabase first."; return; }
  $("#ucToggle").checked = data.under_construction; $("#ucToggle").disabled = false;
  $("#ucText").textContent = UC_TEXT[data.under_construction];
}
$("#ucToggle").onchange = async (e) => {
  const on = e.target.checked;
  e.target.disabled = true;
  const { data, error } = await db.from("settings").update({ under_construction: on }).eq("id", 1).select();
  e.target.disabled = false;
  if (error || !data?.length) { e.target.checked = !on; toast(error ? error.message : "Not allowed"); return; }
  $("#ucText").textContent = UC_TEXT[on];
  toast(on ? "Shop is now under construction" : "Shop is open");
};

// ===== Tabs =====
document.querySelector(".tabs").onclick = (e) => {
  const t = e.target.dataset.tab; if (!t) return;
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === t));
  $("#tab-products").hidden = t !== "products";
  $("#tab-orders").hidden = t !== "orders";
};

// ===== Products =====
async function loadProducts() {
  const { data, error } = await db.from("products").select("*").order("sort").order("created_at");
  if (error) { $("#list").innerHTML = `<tr><td class="err">${esc(error.message)}</td></tr>`; return; }
  products = data;
  $("#list").innerHTML = `<tr><th></th><th>Product</th><th>Type</th><th>Price</th><th>Stock</th><th>Shown</th><th></th></tr>` +
    data.map(p => `<tr>
      <td>${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : "—"}</td>
      <td><strong>${esc([p.brand, p.name].filter(Boolean).join(" "))}</strong>${p.badge ? `<br><small class="muted">${esc(p.badge)}</small>` : ""}</td>
      <td>${esc(p.category)}</td>
      <td>${money(p.price)}${p.old_price ? `<br><s class="muted">${money(p.old_price)}</s>` : ""}</td>
      <td><button class="link" data-stock="${p.id}">${p.in_stock ? "In stock" : "Sold out"}</button></td>
      <td>${p.active ? "Yes" : "Hidden"}</td>
      <td><button class="link" data-edit="${p.id}">Edit</button><button class="link err" data-del="${p.id}">Delete</button></td>
    </tr>`).join("");
}

$("#list").onclick = async (e) => {
  const { edit, del, stock } = e.target.dataset;
  if (edit) fillForm(products.find(p => p.id === edit));
  if (stock) {
    const p = products.find(x => x.id === stock);
    await db.from("products").update({ in_stock: !p.in_stock }).eq("id", stock);
    loadProducts();
  }
  if (del) {
    const p = products.find(x => x.id === del);
    if (!confirm(`Delete "${p.name}" forever? To hide it instead, untick "Show in shop".`)) return;
    const { error } = await db.from("products").delete().eq("id", del);
    toast(error ? error.message : "Deleted"); loadProducts();
  }
};

function fillForm(p) {
  const f = $("#form");
  f.reset();
  for (const [k, v] of Object.entries(p)) {
    const el = f.elements[k]; if (!el || el.type === "file") continue;
    if (el.type === "checkbox") el.checked = !!v; else el.value = v ?? "";
  }
  $("#formTitle").textContent = "Edit: " + p.name;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$("#cancel").onclick = () => { $("#form").elements.id.value = ""; $("#formTitle").textContent = "Add product"; };

const num = (v) => v === "" || v == null ? null : Number(v);
$("#form").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, el = f.elements;
  $("#save").disabled = true; $("#formErr").textContent = "";
  try {
    const row = {
      category: el.category.value, brand: el.brand.value.trim(), name: el.name.value.trim(),
      price: num(el.price.value), old_price: num(el.old_price.value), badge: el.badge.value.trim(),
      flavour: el.flavour.value.trim(), strength: el.strength.value.trim(), level: num(el.level.value) || 0,
      format: el.format.value.trim(), pouches: num(el.pouches.value), sort: num(el.sort.value) ?? 100,
      description: el.description.value.trim(), in_stock: el.in_stock.checked, active: el.active.checked
    };
    const file = el.photo.files[0];
    if (file) {
      const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-").toLowerCase()}`;
      const up = await db.storage.from("product-images").upload(path, file, { cacheControl: "31536000" });
      if (up.error) throw up.error;
      row.image_url = db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    }
    const id = el.id.value;
    const { error } = id ? await db.from("products").update(row).eq("id", id) : await db.from("products").insert(row);
    if (error) throw error;
    toast("Saved"); f.reset(); el.id.value = ""; $("#formTitle").textContent = "Add product";
    loadProducts();
  } catch (err) {
    $("#formErr").textContent = err.message;
  } finally {
    $("#save").disabled = false;
  }
};

// ===== Orders =====
const STATUSES = ["new", "confirmed", "delivered", "cancelled"];
const PAY_STATUS = ["pending", "paid", "refunded"];
const PAY = { cod: "Cash on delivery", instapay: "InstaPay", card: "Card" };
async function loadOrders() {
  const { data, error } = await db.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) { $("#orders").innerHTML = `<tr><td class="err">${esc(error.message)}</td></tr>`; return; }
  $("#orders").innerHTML = `<tr><th>Date / ref</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr>` +
    (data.length ? data.map(o => `<tr>
      <td>${new Date(o.created_at).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}<br><strong>${esc(o.ref || "")}</strong></td>
      <td><strong>${esc(o.customer_name)}</strong><br>${esc(o.phone)}<br><small class="muted">${esc(o.area)} — ${esc(o.address)}${o.notes ? "<br>" + esc(o.notes) : ""}</small></td>
      <td>${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join("<br>")}</td>
      <td>${money(o.total ?? o.subtotal)}</td>
      <td>${PAY[o.payment_method] || "Cash"}<br><select data-pay="${o.id}">${PAY_STATUS.map(s => `<option ${s === o.payment_status ? "selected" : ""}>${s}</option>`).join("")}</select></td>
      <td><select data-order="${o.id}">${STATUSES.map(s => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}</select></td>
    </tr>`).join("") : `<tr><td colspan="6" class="muted">No orders yet.</td></tr>`);
}
$("#orders").onchange = async (e) => {
  const { order, pay } = e.target.dataset; if (!order && !pay) return;
  const change = order ? { status: e.target.value } : { payment_status: e.target.value };
  const { error } = await db.from("orders").update(change).eq("id", order || pay);
  toast(error ? error.message : "Status updated");
};

start();
