import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  CreditCard,
  Gift,
  MapPin,
  Package,
  Plus,
  Settings,
  Shield,
  Trash2,
} from "lucide-react";
import { fetchMyOrders } from "../api/orders";
import { useAuth } from "../context/AuthContext";
import type { Order, OrderStatus } from "../types";
import { findValidCoupon } from "../utils/coupons";
import { formatARS } from "../utils/currency";

export type AccountTab = "orders" | "payments" | "gift-cards" | "addresses" | "settings";

interface SavedCard {
  id: string;
  brand: string;
  last4: string;
  expiry: string;
  holder: string;
  isDefault: boolean;
}

interface GiftCardItem {
  id: string;
  code: string;
  balance: number;
  addedAt: string;
}

interface AddressItem {
  id: string;
  label: string;
  street: string;
  city: string;
  postalCode: string;
  isDefault: boolean;
}

interface UserPrefs {
  orderUpdates: boolean;
  promotions: boolean;
  twoFactorHint: boolean;
}

const TABS: { id: AccountTab; label: string; icon: typeof Package }[] = [
  { id: "orders", label: "Mis pedidos", icon: Package },
  { id: "payments", label: "Pagos", icon: CreditCard },
  { id: "gift-cards", label: "Tarjetas de regalo", icon: Gift },
  { id: "addresses", label: "Direcciones", icon: MapPin },
  { id: "settings", label: "Configuración", icon: Settings },
];

const STATUS_STYLES: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Pendiente", className: "bg-amber-100 text-amber-800" },
  paid: { label: "Pagado", className: "bg-emerald-100 text-emerald-800" },
  shipped: { label: "Enviado", className: "bg-sky-100 text-sky-800" },
  cancelled: { label: "Cancelado", className: "bg-red-100 text-red-700" },
};

function isValidTab(value: string | null): value is AccountTab {
  return TABS.some((t) => t.id === value);
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function Account() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: AccountTab = isValidTab(tabParam) ? tabParam : "orders";

  const storagePrefix = useMemo(() => `kinetic_account_${user?.id ?? "guest"}`, [user?.id]);

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Payment methods state
  const [cards, setCards] = useState<SavedCard[]>(() =>
    readStorage<SavedCard[]>(`${storagePrefix}_cards`, [
      {
        id: "card-demo-1",
        brand: "Visa",
        last4: "4242",
        expiry: "08/28",
        holder: user?.full_name || "Titular KINETIC",
        isDefault: true,
      },
    ])
  );
  const [showCardForm, setShowCardForm] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardHolder, setCardHolder] = useState(user?.full_name ?? "");

  // Gift cards state
  const [giftCards, setGiftCards] = useState<GiftCardItem[]>(() =>
    readStorage<GiftCardItem[]>(`${storagePrefix}_gifts`, [])
  );
  const [giftCode, setGiftCode] = useState("");
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);

  // Addresses state
  const [addresses, setAddresses] = useState<AddressItem[]>(() =>
    readStorage<AddressItem[]>(`${storagePrefix}_addresses`, [])
  );
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrPostal, setAddrPostal] = useState("");

  // Settings state
  const [prefs, setPrefs] = useState<UserPrefs>(() =>
    readStorage<UserPrefs>(`${storagePrefix}_prefs`, {
      orderUpdates: true,
      promotions: false,
      twoFactorHint: false,
    })
  );
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    localStorage.setItem(`${storagePrefix}_cards`, JSON.stringify(cards));
  }, [cards, storagePrefix]);

  useEffect(() => {
    localStorage.setItem(`${storagePrefix}_gifts`, JSON.stringify(giftCards));
  }, [giftCards, storagePrefix]);

  useEffect(() => {
    localStorage.setItem(`${storagePrefix}_addresses`, JSON.stringify(addresses));
  }, [addresses, storagePrefix]);

  useEffect(() => {
    localStorage.setItem(`${storagePrefix}_prefs`, JSON.stringify(prefs));
  }, [prefs, storagePrefix]);

  useEffect(() => {
    if (activeTab !== "orders") return;
    let cancelled = false;
    setOrdersLoading(true);
    setOrdersError(null);
    fetchMyOrders()
      .then((data) => {
        if (!cancelled) setOrders(data);
      })
      .catch(() => {
        if (!cancelled) setOrdersError("No pudimos cargar tus pedidos.");
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const setTab = (tab: AccountTab) => {
    setSearchParams({ tab });
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cardNumber.replace(/\D/g, "");
    if (digits.length < 4 || !cardExpiry.trim()) return;
    const brand = digits.startsWith("5") ? "Mastercard" : digits.startsWith("3") ? "Amex" : "Visa";
    const newCard: SavedCard = {
      id: `card-${Date.now()}`,
      brand,
      last4: digits.slice(-4),
      expiry: cardExpiry.trim(),
      holder: cardHolder.trim() || user?.full_name || "Titular",
      isDefault: cards.length === 0,
    };
    setCards((prev) => [...prev, newCard]);
    setCardNumber("");
    setCardExpiry("");
    setShowCardForm(false);
  };

  const handleSetDefaultCard = (id: string) => {
    setCards((prev) => prev.map((c) => ({ ...c, isDefault: c.id === id })));
  };

  const handleRemoveCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleRedeemGift = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = giftCode.trim().toUpperCase();
    if (!clean) return;
    if (giftCards.some((g) => g.code === clean)) {
      setGiftFeedback("Esa tarjeta ya fue canjeada en tu cuenta.");
      return;
    }
    const found = findValidCoupon(clean);
    if (!found) {
      setGiftFeedback(
        "Código inválido o expirado. Probá con GIFT25000, KINETIC50000 o NAVIDAD10."
      );
      return;
    }
    if (found.type === "percent") {
      setGiftFeedback(
        `Cupón válido (${found.description}). Ingresalo directo en el Carrito al confirmar tu compra.`
      );
      return;
    }
    const newGift: GiftCardItem = {
      id: `gift-${Date.now()}`,
      code: found.code,
      balance: found.value,
      addedAt: new Date().toLocaleDateString("es-AR"),
    };
    setGiftCards((prev) => [newGift, ...prev]);
    setGiftCode("");
    setGiftFeedback(`Tarjeta canjeada con éxito (+${formatARS(found.value)} de saldo).`);
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrStreet.trim() || !addrCity.trim()) return;
    const newAddr: AddressItem = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || "Casa",
      street: addrStreet.trim(),
      city: addrCity.trim(),
      postalCode: addrPostal.trim() || "—",
      isDefault: addresses.length === 0,
    };
    setAddresses((prev) => [...prev, newAddr]);
    setAddrLabel("");
    setAddrStreet("");
    setAddrCity("");
    setAddrPostal("");
    setShowAddressForm(false);
  };

  const handleTogglePref = (key: keyof UserPrefs) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 1800);
  };

  const totalGiftBalance = giftCards.reduce((acc, g) => acc + g.balance, 0);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 border-b border-black/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-black/45">
            Mi cuenta
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-black">
            {user?.full_name}
          </h1>
          <p className="text-sm text-black/60">{user?.email}</p>
        </div>
        {user?.auth_provider === "google" && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-black/10 bg-[#F0F0F0] px-3 py-1 text-xs font-medium text-black/75">
            <Shield className="h-3.5 w-3.5" />
            Conectado con Google
          </span>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="flex flex-row gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTab(tab.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? "bg-black text-white"
                    : "text-black/70 hover:bg-[#F0F0F0] hover:text-black"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <section className="min-w-0 rounded-2xl border border-black/10 bg-white p-4 sm:p-6">
          {activeTab === "orders" && (
            <div>
              <h2 className="font-display text-xl font-bold text-black">Mis pedidos</h2>
              <p className="mt-1 text-sm text-black/60">
                Historial de compras realizadas con tu cuenta.
              </p>

              {ordersLoading ? (
                <p className="mt-6 text-sm text-black/50">Cargando pedidos...</p>
              ) : ordersError ? (
                <p className="mt-6 text-sm text-red-600">{ordersError}</p>
              ) : orders.length === 0 ? (
                <div className="mt-6 rounded-xl bg-[#F7F7F7] p-6 text-center">
                  <Package className="mx-auto h-8 w-8 text-black/30" />
                  <p className="mt-2 text-sm font-medium text-black/70">
                    Todavía no tienes pedidos registrados.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  {orders.map((order) => {
                    const st =
                      order.status === "pending" && order.payment_method === "transfer"
                        ? { label: "Orden en espera de aprobación", className: "bg-amber-100 text-amber-800" }
                        : STATUS_STYLES[order.status] ?? STATUS_STYLES.pending;
                    return (
                      <div
                        key={order.id}
                        className="rounded-xl border border-black/10 p-4 transition-colors hover:border-black/25"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-sm font-semibold text-black">
                              Orden #{order.id}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.className}`}
                            >
                              {st.label}
                            </span>
                          </div>
                          <span className="font-mono text-sm font-bold text-black">
                            ${order.total_amount}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-black/50">
                          {new Date(order.created_at).toLocaleString("es-AR")} ·{" "}
                          {order.items.length} producto(s)
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "payments" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-black">
                    Métodos de pago
                  </h2>
                  <p className="mt-1 text-sm text-black/60">
                    Administra tus tarjetas guardadas para futuras compras.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCardForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-black/85"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar tarjeta
                </button>
              </div>

              {showCardForm && (
                <form
                  onSubmit={handleAddCard}
                  className="mt-5 grid gap-3 rounded-xl border border-black/10 bg-[#F7F7F7] p-4 sm:grid-cols-3"
                >
                  <input
                    type="text"
                    placeholder="Número de tarjeta"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    required
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="MM/AA"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    required
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="Titular"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <div className="flex justify-end gap-2 sm:col-span-3">
                    <button
                      type="button"
                      onClick={() => setShowCardForm(false)}
                      className="rounded-full px-4 py-1.5 text-xs font-medium text-black/60 hover:text-black"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="rounded-full bg-black px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      Guardar tarjeta
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-6 space-y-3">
                {cards.length === 0 ? (
                  <p className="text-sm text-black/55">No tienes tarjetas guardadas.</p>
                ) : (
                  cards.map((card) => (
                    <div
                      key={card.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/10 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F0F0F0]">
                          <CreditCard className="h-5 w-5 text-black" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-black">
                            {card.brand} terminada en •••• {card.last4}
                          </p>
                          <p className="text-xs text-black/55">
                            Vence {card.expiry} · {card.holder}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {card.isDefault ? (
                          <span className="rounded-full bg-black px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            Principal
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultCard(card.id)}
                            className="rounded-full border border-black/15 px-3 py-1 text-xs font-medium text-black/75 hover:border-black hover:text-black"
                          >
                            Usar como principal
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveCard(card.id)}
                          aria-label="Eliminar tarjeta"
                          className="rounded-full p-1.5 text-black/45 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "gift-cards" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-black">
                    Tarjetas de regalo
                  </h2>
                  <p className="mt-1 text-sm text-black/60">
                    Canjea códigos promocionales o gift cards de KINETIC.
                  </p>
                </div>
                <div className="rounded-xl bg-[#F0F0F0] px-4 py-2 text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-black/50">
                    Saldo disponible
                  </p>
                  <p className="font-mono text-lg font-bold text-black">
                    {formatARS(totalGiftBalance)}
                  </p>
                </div>
              </div>

              <form onSubmit={handleRedeemGift} className="mt-5 flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Ingresa tu código (ej: KINETIC-50)"
                  value={giftCode}
                  onChange={(e) => setGiftCode(e.target.value)}
                  className="w-full min-w-0 flex-1 rounded-xl border border-black/15 px-3.5 py-2 text-sm uppercase outline-none focus:border-black sm:min-w-[220px]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-black px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-black/85"
                >
                  Canjear
                </button>
              </form>

              {giftFeedback && (
                <p className="mt-2 text-xs font-medium text-black/75">{giftFeedback}</p>
              )}

              <div className="mt-6 space-y-3">
                {giftCards.length === 0 ? (
                  <div className="rounded-xl bg-[#F7F7F7] p-6 text-center">
                    <Gift className="mx-auto h-8 w-8 text-black/30" />
                    <p className="mt-2 text-sm text-black/60">
                      No tienes tarjetas de regalo canjeadas todavía.
                    </p>
                  </div>
                ) : (
                  giftCards.map((gift) => (
                    <div
                      key={gift.id}
                      className="flex items-center justify-between rounded-xl border border-black/10 p-4"
                    >
                      <div>
                        <p className="font-mono text-sm font-semibold text-black">{gift.code}</p>
                        <p className="text-xs text-black/50">Canjeada el {gift.addedAt}</p>
                      </div>
                      <span className="font-mono text-sm font-bold text-emerald-700">
                        +{formatARS(gift.balance)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "addresses" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-black">Direcciones</h2>
                  <p className="mt-1 text-sm text-black/60">
                    Direcciones de envío guardadas en tu perfil.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddressForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-black/85"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nueva dirección
                </button>
              </div>

              {showAddressForm && (
                <form
                  onSubmit={handleAddAddress}
                  className="mt-5 grid gap-3 rounded-xl border border-black/10 bg-[#F7F7F7] p-4 sm:grid-cols-2"
                >
                  <input
                    type="text"
                    placeholder="Etiqueta (ej: Casa, Oficina)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="Calle y altura"
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    required
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="Ciudad / Provincia"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    required
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="Código postal"
                    value={addrPostal}
                    onChange={(e) => setAddrPostal(e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                  />
                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="rounded-full px-4 py-1.5 text-xs font-medium text-black/60 hover:text-black"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="rounded-full bg-black px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      Guardar dirección
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-6 space-y-3">
                {addresses.length === 0 ? (
                  <div className="rounded-xl bg-[#F7F7F7] p-6 text-center">
                    <MapPin className="mx-auto h-8 w-8 text-black/30" />
                    <p className="mt-2 text-sm text-black/60">
                      Aún no agregaste direcciones de envío.
                    </p>
                  </div>
                ) : (
                  addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex items-center justify-between rounded-xl border border-black/10 p-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-black">{addr.label}</p>
                        <p className="text-xs text-black/65">
                          {addr.street} · {addr.city} (CP {addr.postalCode})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAddresses((prev) => prev.filter((a) => a.id !== addr.id))
                        }
                        aria-label="Eliminar dirección"
                        className="rounded-full p-1.5 text-black/45 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === "settings" && (
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-black">Configuración</h2>
                  <p className="mt-1 text-sm text-black/60">
                    Preferencias de cuenta y notificaciones.
                  </p>
                </div>
                {prefsSaved && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <Check className="h-3.5 w-3.5" />
                    Guardado
                  </span>
                )}
              </div>

              <div className="mt-6 space-y-4">
                <div className="rounded-xl border border-black/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-black/45">
                    Datos del perfil
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-black/50">Nombre completo</p>
                      <p className="text-sm font-semibold text-black">{user?.full_name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-black/50">Correo electrónico</p>
                      <p className="break-all text-sm font-semibold text-black">{user?.email}</p>
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-black/10 rounded-xl border border-black/10">
                  <label className="flex cursor-pointer items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-black">
                        Actualizaciones de pedidos
                      </p>
                      <p className="text-xs text-black/55">
                        Recibe avisos por email cuando cambie el estado de tu compra.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.orderUpdates}
                      onChange={() => handleTogglePref("orderUpdates")}
                      className="h-4 w-4 shrink-0 accent-black"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-black">
                        Novedades y lanzamientos
                      </p>
                      <p className="text-xs text-black/55">
                        Entérate primero de nuevos productos y promociones KINETIC.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.promotions}
                      onChange={() => handleTogglePref("promotions")}
                      className="h-4 w-4 shrink-0 accent-black"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
