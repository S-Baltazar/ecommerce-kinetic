import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import type { Cart, Order, Product, User } from "../types";
import { DEMO_PRODUCTS } from "./demoCatalog";

const KEYS = {
  PRODUCTS: "kinetic_demo_products",
  USERS: "kinetic_demo_users",
  CURRENT_USER_ID: "kinetic_demo_current_user_id",
  CARTS: "kinetic_demo_carts",
  ORDERS: "kinetic_demo_orders",
};

interface DemoUserRecord extends User {
  password: string;
}

const DEFAULT_USERS: DemoUserRecord[] = [
  {
    id: 1,
    email: "admin@tienda.com",
    full_name: "Admin KINETIC (Demo)",
    role: "admin",
    is_active: true,
    created_at: new Date().toISOString(),
    password: "Admin1234!",
  },
  {
    id: 2,
    email: "demo@kinetic.com",
    full_name: "Cliente Demo",
    role: "customer",
    is_active: true,
    created_at: new Date().toISOString(),
    password: "Demo1234!",
  },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function getProducts(): Product[] {
  const stored = readJson<Product[] | null>(KEYS.PRODUCTS, null);
  if (stored && stored.length > 0) return stored;
  writeJson(KEYS.PRODUCTS, DEMO_PRODUCTS);
  return DEMO_PRODUCTS;
}

function getUsers(): DemoUserRecord[] {
  const stored = readJson<DemoUserRecord[] | null>(KEYS.USERS, null);
  if (stored && stored.length > 0) return stored;
  writeJson(KEYS.USERS, DEFAULT_USERS);
  return DEFAULT_USERS;
}

function getCurrentUser(config: InternalAxiosRequestConfig): DemoUserRecord | null {
  const auth = String(config.headers?.Authorization ?? "");
  const match = auth.match(/^Bearer demo-token-(\d+)$/);
  if (match) {
    const uid = Number(match[1]);
    return getUsers().find((u) => u.id === uid) ?? null;
  }
  const savedId = readJson<number | null>(KEYS.CURRENT_USER_ID, null);
  if (savedId) {
    return getUsers().find((u) => u.id === savedId) ?? null;
  }
  return null;
}

function getCartForUser(userId: number): Cart {
  const allCarts = readJson<Record<string, { product_id: number; quantity: number }[]>>(KEYS.CARTS, {});
  const entries = allCarts[String(userId)] ?? [];
  const products = getProducts();
  const items = entries
    .map((e, idx) => {
      const product = products.find((p) => p.id === e.product_id);
      if (!product) return null;
      return {
        id: idx + 1,
        product_id: e.product_id,
        quantity: e.quantity,
        subtotal: (Number(product.price) * e.quantity).toFixed(2),
        product,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const total = items
    .reduce((acc, item) => acc + Number(item.product.price) * item.quantity, 0)
    .toFixed(2);
  return { items, total };
}

function saveCartEntries(userId: number, entries: { product_id: number; quantity: number }[]): Cart {
  const allCarts = readJson<Record<string, { product_id: number; quantity: number }[]>>(KEYS.CARTS, {});
  allCarts[String(userId)] = entries;
  writeJson(KEYS.CARTS, allCarts);
  return getCartForUser(userId);
}

function ok<T>(config: InternalAxiosRequestConfig, data: T, status = 200): AxiosResponse<T> {
  return { data, status, statusText: "OK", headers: {}, config };
}

function err(config: InternalAxiosRequestConfig, status: number, detail: string): never {
  throw {
    isAxiosError: true,
    response: { status, data: { detail } },
    config,
    message: detail,
  };
}

function parseBody(data: unknown): Record<string, unknown> {
  if (!data) return {};
  if (typeof data === "string") {
    try {
      return JSON.parse(data) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return data as Record<string, unknown>;
}

const POPULAR_GAMES = [
  {
    app_id: 730,
    name: "Counter-Strike 2",
    header_image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/730/header.jpg",
    genres: ["Action", "FPS"],
    metacritic_score: 83,
    min_cpu: "Intel Core i5-750 / Ryzen 3 1200",
    min_ram_gb: 8,
    min_gpu: "GTX 1050 / RX 560",
    rec_cpu: "Intel Core i5-10400 / Ryzen 5 3600",
    rec_ram_gb: 16,
    rec_gpu: "RTX 2060 / RX 6600",
  },
  {
    app_id: 1091500,
    name: "Cyberpunk 2077",
    header_image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg",
    genres: ["RPG", "Open World"],
    metacritic_score: 86,
    min_cpu: "Intel Core i7-6700 / Ryzen 5 1600",
    min_ram_gb: 12,
    min_gpu: "GTX 1060 6GB / RX 580",
    rec_cpu: "Intel Core i7-12700 / Ryzen 7 7800X3D",
    rec_ram_gb: 16,
    rec_gpu: "RTX 3070 / RX 6800 XT",
  },
  {
    app_id: 1245620,
    name: "ELDEN RING",
    header_image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg",
    genres: ["Action RPG"],
    metacritic_score: 94,
    min_cpu: "Intel Core i5-8400 / Ryzen 3 3300X",
    min_ram_gb: 12,
    min_gpu: "GTX 1060 3GB / RX 580",
    rec_cpu: "Intel Core i7-8700K / Ryzen 5 3600X",
    rec_ram_gb: 16,
    rec_gpu: "RTX 3060 / RX 6700 XT",
  },
];

export const demoAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? "get").toLowerCase();
  const rawUrl = config.url ?? "/";
  const path = rawUrl.split("?")[0];
  const body = parseBody(config.data);

  // --- PRODUCTS ---
  if (method === "get" && path === "/products") {
    const params = (config.params ?? {}) as Record<string, string | number | undefined>;
    let list = getProducts().filter((p) => p.is_active);
    if (params.q) {
      const q = String(params.q).toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
    }
    if (params.category) {
      list = list.filter((p) => p.category === String(params.category));
    }
    if (params.min_price !== undefined && params.min_price !== "") {
      list = list.filter((p) => Number(p.price) >= Number(params.min_price));
    }
    if (params.max_price !== undefined && params.max_price !== "") {
      list = list.filter((p) => Number(p.price) <= Number(params.max_price));
    }
    return ok(config, list);
  }

  const productMatch = path.match(/^\/products\/(\d+)$/);
  if (method === "get" && productMatch) {
    const id = Number(productMatch[1]);
    const found = getProducts().find((p) => p.id === id && p.is_active);
    if (!found) err(config, 404, "Product not found");
    return ok(config, found);
  }

  // --- AUTH ---
  if (method === "post" && path === "/auth/register") {
    const users = getUsers();
    const email = String(body.email ?? "").trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      err(config, 400, "Email already registered");
    }
    const newUser: DemoUserRecord = {
      id: Math.max(0, ...users.map((u) => u.id)) + 1,
      email,
      full_name: String(body.full_name ?? "Usuario Demo"),
      role: "customer",
      is_active: true,
      created_at: new Date().toISOString(),
      password: String(body.password ?? ""),
    };
    writeJson(KEYS.USERS, [...users, newUser]);
    const { password: _p, ...publicUser } = newUser;
    return ok(config, publicUser, 201);
  }

  if (method === "post" && path === "/auth/login") {
    const users = getUsers();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const user = users.find((u) => u.email.toLowerCase() === email && u.password === password);
    if (!user) err(config, 401, "Credenciales inválidas (Demo: admin@tienda.com / Admin1234!)");
    writeJson(KEYS.CURRENT_USER_ID, user.id);
    return ok(config, { access_token: `demo-token-${user.id}`, token_type: "bearer" });
  }

  if (method === "post" && path === "/auth/google") {
    const user = getUsers()[1];
    writeJson(KEYS.CURRENT_USER_ID, user.id);
    return ok(config, { access_token: `demo-token-${user.id}`, token_type: "bearer" });
  }

  if (method === "post" && path === "/auth/logout") {
    localStorage.removeItem(KEYS.CURRENT_USER_ID);
    return ok(config, { message: "Logged out" });
  }

  if (method === "get" && path === "/auth/me") {
    const user = getCurrentUser(config);
    if (!user) err(config, 401, "Not authenticated");
    const { password: _p, ...publicUser } = user;
    return ok(config, publicUser);
  }

  // --- CART ---
  if (path.startsWith("/cart")) {
    const user = getCurrentUser(config);
    if (!user) err(config, 401, "Not authenticated");
    const allCarts = readJson<Record<string, { product_id: number; quantity: number }[]>>(KEYS.CARTS, {});
    const entries = allCarts[String(user.id)] ?? [];

    if (method === "get" && path === "/cart") {
      return ok(config, getCartForUser(user.id));
    }
    if (method === "post" && path === "/cart/items") {
      const pid = Number(body.product_id);
      const qty = Number(body.quantity ?? 1);
      const product = getProducts().find((p) => p.id === pid && p.is_active);
      if (!product) err(config, 404, "Product not found");
      const existing = entries.find((e) => e.product_id === pid);
      const nextQty = (existing?.quantity ?? 0) + qty;
      if (nextQty > product.stock) err(config, 400, "Stock insuficiente");
      const updated = existing
        ? entries.map((e) => (e.product_id === pid ? { ...e, quantity: nextQty } : e))
        : [...entries, { product_id: pid, quantity: qty }];
      return ok(config, saveCartEntries(user.id, updated));
    }
    const itemMatch = path.match(/^\/cart\/items\/(\d+)$/);
    if (method === "patch" && itemMatch) {
      const pid = Number(itemMatch[1]);
      const qty = Number(body.quantity ?? 0);
      const updated =
        qty <= 0
          ? entries.filter((e) => e.product_id !== pid)
          : entries.map((e) => (e.product_id === pid ? { ...e, quantity: qty } : e));
      return ok(config, saveCartEntries(user.id, updated));
    }
    if (method === "delete" && itemMatch) {
      const pid = Number(itemMatch[1]);
      return ok(config, saveCartEntries(user.id, entries.filter((e) => e.product_id !== pid)));
    }
    if (method === "delete" && path === "/cart") {
      return ok(config, saveCartEntries(user.id, []));
    }
  }

  // --- ORDERS & PAYMENTS ---
  if (method === "post" && path === "/orders") {
    const user = getCurrentUser(config);
    if (!user) err(config, 401, "Not authenticated");
    const cart = getCartForUser(user.id);
    if (cart.items.length === 0) err(config, 400, "Carrito vacío");
    const orders = readJson<Order[]>(KEYS.ORDERS, []);
    const newOrder: Order = {
      id: Math.max(0, ...orders.map((o) => o.id)) + 1,
      user_id: user.id,
      total_amount: cart.total,
      whatsapp_number: String(body.whatsapp_number ?? ""),
      payment_method: "transfer",
      payment_receipt_filename: null,
      payment_receipt_data: null,
      status: "pending",
      created_at: new Date().toISOString(),
      items: cart.items.map((ci, idx) => ({
        id: idx + 1,
        product_id: ci.product_id,
        quantity: ci.quantity,
        unit_price: ci.product.price,
        product: ci.product,
      })),
    };
    writeJson(KEYS.ORDERS, [newOrder, ...orders]);
    saveCartEntries(user.id, []);
    return ok(config, newOrder, 201);
  }

  if (method === "get" && path === "/orders/me") {
    const user = getCurrentUser(config);
    if (!user) err(config, 401, "Not authenticated");
    const orders = readJson<Order[]>(KEYS.ORDERS, []).filter((o) => o.user_id === user.id);
    return ok(config, orders);
  }

  if (method === "post" && path === "/payments/checkout") {
    const orderId = Number(body.order_id);
    const paymentMethod = String(body.payment_method ?? "transfer");
    const orders = readJson<Order[]>(KEYS.ORDERS, []);
    const order = orders.find((o) => o.id === orderId);
    if (!order) err(config, 404, "Order not found");
    const baseTotal = Number(order.total_amount);
    const isTransfer = paymentMethod === "transfer";
    const totalCharged = isTransfer ? baseTotal : Math.round(baseTotal * 1.12);
    const installments = Number(body.installments ?? 1);
    order.payment_method = paymentMethod;
    order.status = isTransfer ? "pending" : "paid";
    writeJson(KEYS.ORDERS, orders);
    return ok(config, {
      mode: isTransfer ? "transfer" : "demo",
      order_id: order.id,
      order_status: order.status,
      payment_method: paymentMethod,
      installments,
      total_charged: totalCharged.toFixed(2),
      installment_amount: (totalCharged / installments).toFixed(2),
      transfer_alias: isTransfer ? "SOBRA.MOLETA.ARQ" : undefined,
      message: isTransfer
        ? "Modo Demo: comprobante registrado (alias SOBRA.MOLETA.ARQ)."
        : "Modo Demo: pago simulado aprobado.",
    });
  }

  if (method === "post" && path === "/payments/confirm") {
    return ok(config, { order_id: Number(body.order_id ?? 1), order_status: "paid" });
  }

  // --- ADMIN ---
  if (path.startsWith("/admin")) {
    const user = getCurrentUser(config);
    if (!user || user.role !== "admin") err(config, 403, "Admin required");
    if (method === "get" && path === "/admin/products") return ok(config, getProducts());
    if (method === "post" && path === "/admin/products") {
      const products = getProducts();
      const created: Product = {
        id: Math.max(0, ...products.map((p) => p.id)) + 1,
        name: String(body.name ?? "Producto"),
        description: String(body.description ?? ""),
        price: String(body.price ?? "0.00"),
        stock: Number(body.stock ?? 0),
        category: String(body.category ?? "General"),
        image_url: String(body.image_url ?? ""),
        is_active: true,
        created_at: new Date().toISOString(),
      };
      writeJson(KEYS.PRODUCTS, [created, ...products]);
      return ok(config, created, 201);
    }
    const admProdMatch = path.match(/^\/admin\/products\/(\d+)$/);
    if (admProdMatch && method === "put") {
      const pid = Number(admProdMatch[1]);
      const products = getProducts().map((p) => (p.id === pid ? { ...p, ...body } : p));
      writeJson(KEYS.PRODUCTS, products);
      return ok(config, products.find((p) => p.id === pid));
    }
    if (admProdMatch && method === "delete") {
      const pid = Number(admProdMatch[1]);
      const products = getProducts().map((p) => (p.id === pid ? { ...p, is_active: false } : p));
      writeJson(KEYS.PRODUCTS, products);
      return ok(config, products.find((p) => p.id === pid));
    }
    if (method === "get" && path === "/admin/orders") return ok(config, readJson<Order[]>(KEYS.ORDERS, []));
    if (method === "delete" && path === "/admin/orders") {
      const orders = readJson<Order[]>(KEYS.ORDERS, []);
      writeJson(KEYS.ORDERS, []);
      return ok(config, { deleted_orders: orders.length });
    }
    const admOrdMatch = path.match(/^\/admin\/orders\/(\d+)$/);
    if (admOrdMatch && method === "delete") {
      const oid = Number(admOrdMatch[1]);
      writeJson(KEYS.ORDERS, readJson<Order[]>(KEYS.ORDERS, []).filter((o) => o.id !== oid));
      return ok(config, { deleted_order_id: oid });
    }
    const admStatusMatch = path.match(/^\/admin\/orders\/(\d+)\/status$/);
    if (admStatusMatch && method === "patch") {
      const oid = Number(admStatusMatch[1]);
      const orders = readJson<Order[]>(KEYS.ORDERS, []).map((o) =>
        o.id === oid ? { ...o, status: String(body.status) as Order["status"] } : o
      );
      writeJson(KEYS.ORDERS, orders);
      return ok(config, orders.find((o) => o.id === oid));
    }
    if (method === "get" && path === "/admin/users") {
      return ok(config, getUsers().map(({ password: _p, ...u }) => u));
    }
  }

  // --- CHAT ---
  if (method === "post" && path === "/chat") {
    const msg = String(body.message ?? "").toLowerCase();
    const matches = getProducts()
      .filter((p) => p.is_active && msg.split(/\s+/).some((w) => w.length > 3 && p.name.toLowerCase().includes(w)))
      .slice(0, 2);
    const reply =
      matches.length > 0
        ? `¡Hola! Soy **Kiny** (Modo Demo). Te recomiendo: ${matches.map((m) => `**${m.name}** ($${Number(m.price).toLocaleString("es-AR")})`).join(" o ")}.`
        : "¡Hola! Soy **Kiny** en Modo Demo de GitHub Pages. Podés explorar los 86 productos, usar Armá tu PC o simular una compra completa.";
    return ok(config, { reply });
  }

  // --- PC TEST ---
  if (method === "get" && path === "/pc-test/games/popular") return ok(config, POPULAR_GAMES);
  if (method === "get" && path === "/pc-test/games/search") {
    const q = String((config.params as Record<string, string>)?.q ?? "").toLowerCase();
    return ok(config, POPULAR_GAMES.filter((g) => g.name.toLowerCase().includes(q)));
  }
  if (method === "post" && path === "/pc-test/analyze") {
    return ok(config, {
      game: POPULAR_GAMES[0],
      meets_minimum: true,
      meets_recommended: true,
      verdict: "Corre fluido en 1080p/1440p (Modo Demo)",
      summary: "Tu configuración simulada supera los requisitos recomendados.",
      bottlenecks: [],
      upgrade_suggestions: [],
    });
  }

  err(config, 404, `Demo endpoint not implemented: ${method.toUpperCase()} ${path}`);
};
