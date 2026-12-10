
/* ==================================
   SOPRANO - KONFIGURACJA
================================== */

// Wklej dane swojego projektu Supabase:
const SUPABASE_URL = "https://yqebwqyrlpsfuqqwubpq.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_U15J_eEiqSWd-pSIQ-1fWw_vgkvDls9";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

let cart = JSON.parse(localStorage.getItem("soprano-cart") || "[]");
let products = [];

const money = value =>
  Number(value).toFixed(2).replace(".", ",") + " zł";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* ==================================
   PRODUKTY
================================== */

async function loadProducts() {
  const category = document.getElementById("category-filter").value;
  let query = db.from("products")
    .select("*")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (category !== "Wszystkie") {
    query = query.eq("category", category);
  }

  const { data, error } = await query;

  if (error) {
    document.getElementById("products-list").textContent =
      "Nie udało się pobrać produktów.";
    return;
  }

  products = data || [];
  const container = document.getElementById("products-list");
  container.innerHTML = "";

  if (!products.length) {
    container.textContent = "Wkrótce pojawią się tutaj nasze produkty.";
    return;
  }

  products.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";

    card.innerHTML = `
      <img src="${escapeHTML(product.image_url || "")}"
           alt="${escapeHTML(product.name)}">
      <h3>${escapeHTML(product.name)}</h3>
      <p>${escapeHTML(product.category)}</p>
      <strong>${money(product.price)}</strong>
      <p>${escapeHTML(product.description)}</p>
      <button> DODAJ DO KOSZYKA </button>
    `;

    card.querySelector("button").onclick = () => addToCart(product.id);
    container.appendChild(card);
  });
}

/* ==================================
   KOSZYK
================================== */

function saveCart() {
  localStorage.setItem("soprano-cart", JSON.stringify(cart));
  updateCart();
}

function addToCart(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  let size = "";

  if (product.sizes?.length) {
    size = prompt(
      "Wybierz rozmiar: " + product.sizes.join(", ")
    );

    if (!size) return;

    if (!product.sizes.includes(size.trim())) {
      alert("Nieprawidłowy rozmiar.");
      return;
    }

    size = size.trim();
  }

  const existing = cart.find(
    item => item.id === id && item.size === size
  );

  if (existing) {
    existing.quantity = Math.min(existing.quantity + 1, 10);
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      image_url: product.image_url,
      size,
      quantity: 1
    });
  }

  saveCart();
  alert("Produkt dodany do koszyka!");
}

function updateCart() {
  document.getElementById("cart-count").textContent =
    cart.reduce((sum, item) => sum + item.quantity, 0);

  const container = document.getElementById("cart-items");
  container.innerHTML = "";

  cart.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "cart-row";

    row.innerHTML = `
      <strong>${escapeHTML(item.name)}</strong>
      <p>Rozmiar: ${escapeHTML(item.size || "Nie dotyczy")}</p>
      <p>${money(item.price)} × ${item.quantity}</p>
      <button class="minus">−</button>
      <button class="plus">+</button>
      <button class="remove">Usuń</button>
    `;

    row.querySelector(".minus").onclick = () => {
      item.quantity--;
      if (item.quantity <= 0) cart.splice(index, 1);
      saveCart();
    };

    row.querySelector(".plus").onclick = () => {
      if (item.quantity < 10) item.quantity++;
      saveCart();
    };

    row.querySelector(".remove").onclick = () => {
      cart.splice(index, 1);
      saveCart();
    };

    container.appendChild(row);
  });

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  document.getElementById("cart-total").textContent = money(total);
}

function showCart() {
  document.getElementById("cart-modal").style.display = "block";
}

function closeModal(id) {
  document.getElementById(id).style.display = "none";
}

/* ==================================
   ZAMÓWIENIA
================================== */

document.getElementById("checkout-form").onsubmit = async event => {
  event.preventDefault();

  if (!cart.length) {
    alert("Twój koszyk jest pusty.");
    return;
  }

  const button = event.submitter;
  button.disabled = true;

  const items = cart.map(item => ({
    product_id: item.id,
    quantity: item.quantity,
    size: item.size || null
  }));

  const { data, error } = await db.rpc("create_order", {
    p_name: document.getElementById("customer-name").value,
    p_email: document.getElementById("customer-email").value,
    p_phone: document.getElementById("customer-phone").value,
    p_address: document.getElementById("customer-address").value,
    p_items: items
  });

  button.disabled = false;

  if (error) {
    alert("Nie udało się złożyć zamówienia: " + error.message);
    return;
  }

  cart = [];
  saveCart();
  event.target.reset();
  closeModal("cart-modal");

  alert("Dziękujemy! Twoje zamówienie zostało złożone. Numer: " + data);
};

/* ==================================
   PANEL ADMINISTRATORA
================================== */

function openAdmin() {
  document.getElementById("admin-modal").style.display = "block";
}

async function checkAdmin() {
 const { data: { user }, error: userError } = await db.auth.getUser();

if (userError || !user) {
    alert("Nie jesteś zalogowany. Zaloguj się ponownie.");
    return;
}

const { data: admin, error: adminError } = await db
    .from("SOPRANO ADM")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

if (adminError) {
    console.error("Błąd sprawdzania administratora:", adminError);
    alert("Nie udało się sprawdzić uprawnień administratora: " + adminError.message);
    return;
}

if (!admin) {
    await db.auth.signOut();
    alert("To konto nie ma uprawnień administratora.");
    return;
}

  document.getElementById("login-section").hidden = true;
  document.getElementById("dashboard").hidden = false;

  loadAdminProducts();
  loadOrders();
}

document.getElementById("login-form").onsubmit = async event => {
  event.preventDefault();

  const { error } = await db.auth.signInWithPassword({
    email: document.getElementById("admin-email").value,
    password: document.getElementById("admin-password").value
  });

  if (error) {
    alert("Błędny e-mail lub hasło.");
    return;
  }

  await checkAdmin();
};

async function logoutAdmin() {
  await db.auth.signOut();
  document.getElementById("dashboard").hidden = true;
  document.getElementById("login-section").hidden = false;
  document.getElementById("admin-message").textContent =
    "Wylogowano.";
}

/* ==================================
   DODAWANIE PRODUKTÓW
================================== */

document.getElementById("product-form").onsubmit = async event => {
  event.preventDefault();

  const button = event.submitter;
  button.disabled = true;

  const file = document.getElementById("product-image").files[0];

  if (!file || !file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024) {
    alert("Wybierz zdjęcie o rozmiarze maksymalnie 5 MB.");
    button.disabled = false;
    return;
  }

  const fileName = crypto.randomUUID() + "-" +
    file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  const { error: uploadError } = await db.storage
    .from("product-images")
    .upload(fileName, file);

  if (uploadError) {
    alert("Błąd przesyłania zdjęcia: " + uploadError.message);
    button.disabled = false;
    return;
  }

  const { data: imageData } = db.storage
    .from("product-images")
    .getPublicUrl(fileName);

  const sizes = document.getElementById("product-sizes").value
    .split(",")
    .map(size => size.trim())
    .filter(Boolean);

  const { error } = await db.from("products").insert({
    name: document.getElementById("product-name").value,
    description: document.getElementById("product-description").value,
    price: Number(document.getElementById("product-price").value),
    category: document.getElementById("product-category").value,
    sizes,
    image_url: imageData.publicUrl
  });

  button.disabled = false;

  if (error) {
    alert("Błąd dodawania produktu: " + error.message);
    return;
  }

  event.target.reset();
  alert("Produkt został dodany!");
  loadProducts();
  loadAdminProducts();
};

/* ==================================
   ZARZĄDZANIE PRODUKTAMI
================================== */

async function loadAdminProducts() {
  const { data, error } = await db.from("products")
    .select("*")
    .order("created_at", { ascending: false });

  const container = document.getElementById("admin-products");
  container.innerHTML = "";

  if (error) {
    container.textContent = "Nie udało się pobrać produktów.";
    return;
  }

  data.forEach(product => {
    const row = document.createElement("div");
    row.className = "admin-product";

    row.innerHTML = `
      <img src="${escapeHTML(product.image_url || "")}">
      <strong>${escapeHTML(product.name)}</strong>
      <p>${money(product.price)}</p>
      <button>${product.active ? "Ukryj" : "Opublikuj"}</button>
      <button class="delete">Usuń</button>
    `;

    row.querySelector("button").onclick = async () => {
      const { error } = await db.from("products")
        .update({ active: !product.active })
        .eq("id", product.id);

      if (error) alert(error.message);
      loadAdminProducts();
      loadProducts();
    };

    row.querySelector(".delete").onclick = async () => {
      if (!confirm("Czy na pewno usunąć produkt?")) return;

      const { error } = await db.from("products")
        .delete()
        .eq("id", product.id);

      if (error) {
        alert(error.message);
        return;
      }

      loadAdminProducts();
      loadProducts();
    };

    container.appendChild(row);
  });
}

/* ==================================
   ZAMÓWIENIA ADMINA
================================== */

async function loadOrders() {
  const { data, error } = await db.from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  const container = document.getElementById("admin-orders");
  container.innerHTML = "";

  if (error) {
    container.textContent = "Nie udało się pobrać zamówień.";
    return;
  }

  if (!data.length) {
    container.textContent = "Brak zamówień.";
    return;
  }

  data.forEach(order => {
    const row = document.createElement("div");
    row.className = "admin-order";

    row.textContent =
      "Zamówienie: " + order.id +
      " | " + order.customer_name +
      " | " + money(order.total) +
      " | " + order.status +
      " | " + order.phone +
      " | " + order.address;

    container.appendChild(row);
  });
}

/* ==================================
   START SKLEPU
================================== */

loadProducts();
updateCart();

window.addEventListener("hashchange", () => {
  if (location.hash === "#admin") openAdmin();
});

if (location.hash === "#admin") openAdmin();
