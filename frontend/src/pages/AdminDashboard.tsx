import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ExternalLink,
  FileText,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Power,
  Receipt,
  Search,
  Settings,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  adminCreateProduct,
  adminDeactivateProduct,
  adminDeleteAllOrders,
  adminDeleteOrder,
  adminFetchOrders,
  adminFetchProducts,
  adminUpdateOrderStatus,
  adminUpdateProduct,
} from "../api/admin";
import { extractApiError } from "../api/client";
import type { Order, OrderStatus, Product, ProductPayload } from "../types";
import {
  getStoreCoupons,
  saveStoreCoupons,
  type CouponType,
  type StoreCoupon,
} from "../utils/coupons";
import { formatARS } from "../utils/currency";

const EMPTY_FORM: ProductPayload = {
  name: "",
  description: "",
  price: "150000",
  stock: 10,
  category: "Periféricos",
  image_url: "",
};

const ORDER_STATUSES: OrderStatus[] = ["pending", "paid", "shipped", "cancelled"];

function getAdminOrderStatusLabel(status: OrderStatus, paymentMethod?: string): string {
  if (status === "pending") {
    return paymentMethod === "transfer" ? "En espera de aprobación" : "Pendiente";
  }
  if (status === "paid") return "Pagado";
  if (status === "shipped") return "Enviado";
  return "Cancelado";
}

type AdminTab = "products" | "orders" | "coupons" | "settings";

function isAdminTab(value: string | null): value is AdminTab {
  return value === "products" || value === "orders" || value === "coupons" || value === "settings";
}

export function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: AdminTab = isAdminTab(tabParam) ? tabParam : "products";
  const setTab = (next: AdminTab) => setSearchParams({ tab: next });

  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<StoreCoupon[]>(() => getStoreCoupons());
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponType, setNewCouponType] = useState<CouponType>("percent");
  const [newCouponValue, setNewCouponValue] = useState("10");
  const [newCouponDesc, setNewCouponDesc] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProductPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingOrders, setDeletingOrders] = useState(false);
  const [receiptModalOrder, setReceiptModalOrder] = useState<Order | null>(null);
  const [itemsModalOrder, setItemsModalOrder] = useState<Order | null>(null);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        String(p.id).includes(q)
    );
  }, [products, productSearch]);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, ords] = await Promise.all([adminFetchProducts(), adminFetchOrders()]);
      setProducts(prods);
      setOrders(ords);
    } catch (err) {
      setError(extractApiError(err, "Error al cargar el panel de administración"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      stock: product.stock,
      category: product.category,
      image_url: product.image_url,
    });
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingId === null) {
        await adminCreateProduct(form);
      } else {
        await adminUpdateProduct(editingId, form);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(extractApiError(err, "No se pudo guardar el producto"));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product: Product) => {
    setError(null);
    try {
      if (product.is_active) {
        await adminDeactivateProduct(product.id);
      } else {
        await adminUpdateProduct(product.id, { is_active: true });
      }
      await loadAll();
    } catch (err) {
      setError(extractApiError(err, "No se pudo cambiar el estado del producto"));
    }
  };

  const handleStatusChange = async (orderId: number, status: OrderStatus) => {
    setError(null);
    try {
      const updated = await adminUpdateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch (err) {
      setError(extractApiError(err, "No se pudo actualizar el estado de la orden"));
    }
  };

  const handleDeleteAllOrders = async () => {
    if (
      !window.confirm(
        "¿Seguro que querés borrar TODAS las órdenes? Esto también las eliminará del historial de los usuarios."
      )
    ) {
      return;
    }
    setDeletingOrders(true);
    setError(null);
    try {
      await adminDeleteAllOrders();
      setOrders([]);
    } catch (err) {
      setError(extractApiError(err, "No se pudieron borrar las órdenes"));
    } finally {
      setDeletingOrders(false);
    }
  };

  const handleDeleteSingleOrder = async (orderId: number) => {
    if (!window.confirm(`¿Eliminar la orden #${orderId}?`)) return;
    setError(null);
    try {
      await adminDeleteOrder(orderId);
      const updatedOrders = await adminFetchOrders();
      setOrders(updatedOrders);
    } catch (err) {
      setError(extractApiError(err, "No se pudo eliminar la orden"));
    }
  };

  const handleAddCoupon = (e: FormEvent) => {
    e.preventDefault();
    const clean = newCouponCode.trim().toUpperCase();
    const numVal = Number(newCouponValue);
    if (!clean || !Number.isFinite(numVal) || numVal <= 0) return;
    const next: StoreCoupon[] = [
      {
        code: clean,
        type: newCouponType,
        value: numVal,
        description:
          newCouponDesc.trim() ||
          (newCouponType === "percent"
            ? `${numVal}% de descuento`
            : `Gift Card ${formatARS(numVal)}`),
        active: true,
      },
      ...coupons.filter((c) => c.code !== clean),
    ];
    setCoupons(next);
    saveStoreCoupons(next);
    setNewCouponCode("");
    setNewCouponDesc("");
  };

  const handleToggleCoupon = (code: string) => {
    const next = coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c));
    setCoupons(next);
    saveStoreCoupons(next);
  };

  const handleDeleteCoupon = (code: string) => {
    const next = coupons.filter((c) => c.code !== code);
    setCoupons(next);
    saveStoreCoupons(next);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white text-black">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 border-b border-black/10 pb-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-black/50">
              Panel de Administración
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold uppercase tracking-tight text-black sm:text-3xl">
              Control de Inventario &amp; Órdenes
            </h1>
          </div>

          {tab === "products" && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-black/85 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Nuevo producto
            </button>
          )}
          {tab === "orders" && orders.length > 0 && (
            <button
              type="button"
              disabled={deletingOrders}
              onClick={handleDeleteAllOrders}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#FF3333]/30 bg-[#FF3333]/10 px-5 py-2.5 text-xs font-semibold text-[#FF3333] transition-colors hover:bg-[#FF3333] hover:text-white disabled:opacity-50 sm:w-auto"
            >
              <Trash2 className="h-4 w-4" />
              {deletingOrders ? "Borrando..." : "Borrar todas las órdenes"}
            </button>
          )}
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:px-5 ${
              tab === "products"
                ? "bg-black text-white"
                : "bg-[#F0F0F0] text-black/70 hover:text-black"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Productos ({products.length})
          </button>

          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:px-5 ${
              tab === "orders"
                ? "bg-black text-white"
                : "bg-[#F0F0F0] text-black/70 hover:text-black"
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            Pedidos recibidos ({orders.length})
          </button>

          <button
            type="button"
            onClick={() => setTab("coupons")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:px-5 ${
              tab === "coupons"
                ? "bg-black text-white"
                : "bg-[#F0F0F0] text-black/70 hover:text-black"
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Cupones y Gift Cards ({coupons.length})
          </button>

          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:px-5 ${
              tab === "settings"
                ? "bg-black text-white"
                : "bg-[#F0F0F0] text-black/70 hover:text-black"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            Configuración
          </button>
        </div>

        {error && (
          <div className="mb-6 rounded-[20px] border border-[#FF3333]/20 bg-[#FF3333]/10 p-4 text-xs font-medium text-[#FF3333]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-xs font-medium uppercase tracking-widest text-black/50">
            Cargando registros...
          </div>
        ) : tab === "products" ? (
          <>
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar producto por nombre, categoría o ID..."
                  className="w-full rounded-full border border-black/15 bg-white py-2.5 pl-10 pr-4 text-sm text-black outline-none transition-colors focus:border-black"
                />
              </div>
              <span className="text-xs font-medium text-black/55">
                {filteredProducts.length} de {products.length} productos
              </span>
            </div>

            <div className="space-y-3 md:hidden">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="rounded-[20px] border border-black/10 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-black/45">
                          #{product.id}
                        </span>
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                            product.is_active
                              ? "bg-emerald-500/10 text-emerald-700"
                              : "bg-[#FF3333]/10 text-[#FF3333]"
                          }`}
                        >
                          {product.is_active ? "Activo" : "Inactivo"}
                        </span>
                      </div>
                      <h3 className="mt-1 truncate text-sm font-bold text-black">
                        {product.name}
                      </h3>
                      <p className="text-xs text-black/55">{product.category}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="rounded-full border border-black/15 p-2 text-black/60 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                        title="Editar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(product)}
                        className="rounded-full border border-black/15 p-2 text-black/60 transition-colors hover:border-[#FF3333]/30 hover:bg-[#FF3333]/10 hover:text-[#FF3333]"
                        title={product.is_active ? "Desactivar" : "Reactivar"}
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-black/10 pt-3 text-xs">
                    <span className="text-black/55">
                      Stock: <strong className="text-black">{product.stock}</strong>
                    </span>
                    <span className="font-bold tabular-nums text-black">
                      {formatARS(product.price)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto rounded-[20px] border border-black/10 bg-white md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F0EEED]/60 text-[11px] font-semibold uppercase tracking-wider text-black/60">
                  <tr>
                    <th className="px-5 py-3.5">ID</th>
                    <th className="px-5 py-3.5">Producto</th>
                    <th className="px-5 py-3.5">Categoría</th>
                    <th className="px-5 py-3.5 text-right">Precio</th>
                    <th className="px-5 py-3.5 text-right">Stock</th>
                    <th className="px-5 py-3.5">Estado</th>
                    <th className="px-5 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="transition-colors hover:bg-[#F0EEED]/30">
                      <td className="px-5 py-3.5 text-xs text-black/50">
                        #{product.id}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-black">
                        {product.name}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-black/60">
                        {product.category}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs font-semibold tabular-nums text-black">
                        {formatARS(product.price)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs font-semibold tabular-nums text-black">
                        {product.stock}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                            product.is_active
                              ? "bg-emerald-500/10 text-emerald-700"
                              : "bg-[#FF3333]/10 text-[#FF3333]"
                          }`}
                        >
                          {product.is_active ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="rounded-full border border-black/15 p-2 text-black/60 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                            title="Editar"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(product)}
                            className="rounded-full border border-black/15 p-2 text-black/60 transition-colors hover:border-[#FF3333]/30 hover:bg-[#FF3333]/10 hover:text-[#FF3333]"
                            title={product.is_active ? "Desactivar" : "Reactivar"}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : tab === "orders" ? (
          orders.length === 0 ? (
            <div className="rounded-[20px] border border-black/10 bg-white p-12 text-center text-sm text-black/50">
              No hay órdenes registradas.
            </div>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {orders.map((order) => {
                  const waDigits = (order.whatsapp_number || "").replace(/\D/g, "");
                  const totalUnits = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <div
                      key={order.id}
                      className="space-y-3 rounded-[20px] border border-black/10 bg-white p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
                        <div>
                          <span className="text-sm font-bold text-black">
                            Orden #{order.id}
                          </span>
                          <p className="text-[11px] text-black/50">
                            {new Date(order.created_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={order.status}
                            onChange={(e) =>
                              handleStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="rounded-full border border-black/15 bg-white px-2.5 py-1 text-xs font-medium text-black outline-none focus:ring-2 focus:ring-black/20"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {getAdminOrderStatusLabel(st, order.payment_method)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteSingleOrder(order.id)}
                            title="Eliminar orden"
                            className="rounded-full border border-black/10 p-1.5 text-black/50 transition-colors hover:border-[#FF3333]/30 hover:bg-[#FF3333]/10 hover:text-[#FF3333]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                            Cliente
                          </p>
                          <p className="font-medium text-black">
                            {order.user?.full_name || `USR-${order.user_id}`}
                          </p>
                          {order.user?.email && (
                            <p className="truncate text-[11px] text-black/55">
                              {order.user.email}
                            </p>
                          )}
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-black/45">
                            WhatsApp
                          </p>
                          {order.whatsapp_number ? (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              {order.whatsapp_number}
                            </a>
                          ) : (
                            <span className="text-black/40">—</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-[#F0EEED] px-2.5 py-0.5 text-[11px] font-medium uppercase text-black/75">
                          {order.payment_method || "—"}
                        </span>
                        {order.payment_receipt_data && (
                          <button
                            type="button"
                            onClick={() => setReceiptModalOrder(order)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <FileText className="h-3 w-3" />
                            Ver comprobante
                          </button>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#F7F7F7] p-3 text-xs">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-black/50">
                            Ítems comprados ({totalUnits} uds.)
                          </span>
                          {order.items.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setItemsModalOrder(order)}
                              className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-black/80 hover:bg-[#EAEAEA]"
                            >
                              <Package className="h-3 w-3" />
                              Ver detalle
                            </button>
                          )}
                        </div>
                        {order.items.length === 0 ? (
                          <p className="text-black/45">Sin ítems registrados.</p>
                        ) : (
                          <ul className="space-y-1 text-black/80">
                            {order.items.map((item) => (
                              <li key={item.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">
                                  <strong className="text-black">{item.quantity}×</strong>{" "}
                                  {item.product?.name || `Producto #${item.product_id}`}
                                </span>
                                <span className="shrink-0 font-medium tabular-nums text-black/65">
                                  {formatARS(Number(item.unit_price) * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-black/10 pt-2.5 text-sm">
                        <span className="text-xs font-medium text-black/55">Total</span>
                        <span className="font-bold tabular-nums text-black">
                          {formatARS(order.total_amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto rounded-[20px] border border-black/10 bg-white md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-black/10 bg-[#F0EEED]/60 text-[11px] font-semibold uppercase tracking-wider text-black/60">
                  <tr>
                    <th className="px-5 py-3.5">Orden</th>
                    <th className="px-5 py-3.5">Cliente</th>
                    <th className="px-5 py-3.5">WhatsApp</th>
                    <th className="px-5 py-3.5">Pago / Comprobante</th>
                    <th className="px-5 py-3.5">Ítems</th>
                    <th className="px-5 py-3.5 text-right">Total</th>
                    <th className="px-5 py-3.5">Fecha</th>
                    <th className="px-5 py-3.5 text-right">Estado / Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {orders.map((order) => {
                    const waDigits = (order.whatsapp_number || "").replace(/\D/g, "");
                    return (
                      <tr key={order.id} className="transition-colors hover:bg-[#F0EEED]/30">
                        <td className="px-5 py-3.5 text-xs font-bold text-black">
                          #{order.id}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-black/75">
                          <div className="font-medium text-black">
                            {order.user?.full_name || `USR-${order.user_id}`}
                          </div>
                          {order.user?.email && (
                            <div className="text-[11px] text-black/50">{order.user.email}</div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {order.whatsapp_number ? (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              {order.whatsapp_number}
                            </a>
                          ) : (
                            <span className="text-black/40">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#F0EEED] px-2.5 py-0.5 text-[11px] font-medium uppercase text-black/75">
                              {order.payment_method || "—"}
                            </span>
                            {order.payment_receipt_data && (
                              <button
                                type="button"
                                onClick={() => setReceiptModalOrder(order)}
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                <FileText className="h-3 w-3" />
                                Ver comprobante
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-black/75">
                          {order.items.length === 0 ? (
                            <span className="text-black/40">0 uds.</span>
                          ) : (
                            <div className="space-y-1.5">
                              <ul className="space-y-0.5">
                                {order.items.slice(0, 2).map((item) => (
                                  <li key={item.id} className="max-w-[220px] truncate">
                                    <span className="font-semibold text-black">
                                      {item.quantity}×
                                    </span>{" "}
                                    {item.product?.name || `Producto #${item.product_id}`}
                                  </li>
                                ))}
                                {order.items.length > 2 && (
                                  <li className="text-[11px] text-black/50">
                                    +{order.items.length - 2} producto
                                    {order.items.length - 2 === 1 ? "" : "s"} más
                                  </li>
                                )}
                              </ul>
                              <button
                                type="button"
                                onClick={() => setItemsModalOrder(order)}
                                className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-[#F7F7F7] px-2.5 py-0.5 text-[11px] font-semibold text-black/80 transition-colors hover:bg-[#EAEAEA]"
                              >
                                <Package className="h-3 w-3" />
                                Ver detalle ({order.items.reduce((sum, i) => sum + i.quantity, 0)} uds.)
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs font-bold tabular-nums text-black">
                          {formatARS(order.total_amount)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-black/50">
                          {new Date(order.created_at).toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleStatusChange(order.id, e.target.value as OrderStatus)
                              }
                              className="rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-black outline-none focus:ring-2 focus:ring-black/20"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {getAdminOrderStatusLabel(st, order.payment_method)}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleDeleteSingleOrder(order.id)}
                              title="Eliminar orden"
                              className="rounded-full border border-black/10 p-1.5 text-black/50 transition-colors hover:border-[#FF3333]/30 hover:bg-[#FF3333]/10 hover:text-[#FF3333]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
          )
        ) : tab === "coupons" ? (
          <div className="space-y-6">
            <form
              onSubmit={handleAddCoupon}
              className="grid gap-3 rounded-[20px] border border-black/10 bg-[#F7F7F7] p-5 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                placeholder="Código (ej: VERANO15)"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value)}
                className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs uppercase outline-none focus:border-black"
              />
              <select
                value={newCouponType}
                onChange={(e) => setNewCouponType(e.target.value as CouponType)}
                className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs outline-none focus:border-black"
              >
                <option value="percent">Porcentaje (%)</option>
                <option value="fixed">Monto fijo (ARS)</option>
              </select>
              <input
                type="number"
                required
                min="1"
                placeholder="Valor (ej: 15 o 25000)"
                value={newCouponValue}
                onChange={(e) => setNewCouponValue(e.target.value)}
                className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs outline-none focus:border-black"
              />
              <button
                type="submit"
                className="rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-black/85"
              >
                Crear cupón
              </button>
              <input
                type="text"
                placeholder="Descripción opcional"
                value={newCouponDesc}
                onChange={(e) => setNewCouponDesc(e.target.value)}
                className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs outline-none focus:border-black sm:col-span-4"
              />
            </form>

            <div className="divide-y divide-black/10 rounded-[20px] border border-black/10 bg-white">
              {coupons.map((c) => (
                <div key={c.code} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-black">{c.code}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          c.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-black/10 text-black/55"
                        }`}
                      >
                        {c.active ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-black/60">{c.description}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-black">
                      {c.type === "percent" ? `${c.value}% OFF` : formatARS(c.value)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleCoupon(c.code)}
                      className="rounded-full border border-black/15 px-3 py-1 text-xs font-medium text-black/75 hover:border-black"
                    >
                      {c.active ? "Pausar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCoupon(c.code)}
                      aria-label="Eliminar cupón"
                      className="rounded-full p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 rounded-[20px] border border-black/10 bg-white p-6 sm:grid-cols-2">
            <div className="rounded-xl bg-[#F7F7F7] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-black/45">
                Pasarela de Pagos
              </p>
              <p className="mt-1 font-display text-lg font-bold text-black">
                Mercado Pago Checkout Pro + Tarjetas
              </p>
              <p className="mt-1 text-xs text-black/60">
                Configurado con soporte de 1, 3, 6, 9 y 12 cuotas y precio especial transferencia.
              </p>
            </div>
            <div className="rounded-xl bg-[#F7F7F7] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-black/45">
                Política de Envío &amp; Armado
              </p>
              <p className="mt-1 font-display text-lg font-bold text-black">
                Envío gratis desde $250.000
              </p>
              <p className="mt-1 text-xs text-black/60">
                Armado profesional bonificado ($0) para configuraciones de ARMA TU PC.
              </p>
            </div>
          </div>
        )}

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-black/10 bg-white p-5 shadow-2xl sm:p-6">
              <div className="flex items-center justify-between border-b border-black/10 pb-4">
                <h2 className="font-display text-lg font-bold uppercase tracking-tight text-black">
                  {editingId === null ? "Nuevo Producto" : `Editar Producto #${editingId}`}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full p-1 text-black/50 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
                    Nombre
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl bg-[#F0F0F0] px-3.5 py-2.5 text-sm text-black outline-none transition-shadow focus:ring-2 focus:ring-black/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
                      Precio ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                      className="w-full rounded-xl bg-[#F0F0F0] px-3.5 py-2.5 text-sm tabular-nums text-black outline-none transition-shadow focus:ring-2 focus:ring-black/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
                      Stock
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={form.stock}
                      onChange={(e) =>
                        setForm({ ...form, stock: Number(e.target.value) })
                      }
                      className="w-full rounded-xl bg-[#F0F0F0] px-3.5 py-2.5 text-sm tabular-nums text-black outline-none transition-shadow focus:ring-2 focus:ring-black/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
                      Categoría
                    </label>
                    <input
                      type="text"
                      required
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full rounded-xl bg-[#F0F0F0] px-3.5 py-2.5 text-sm text-black outline-none transition-shadow focus:ring-2 focus:ring-black/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
                    URL de imagen
                  </label>
                  <input
                    type="text"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    className="w-full rounded-xl bg-[#F0F0F0] px-3.5 py-2.5 text-sm text-black outline-none transition-shadow focus:ring-2 focus:ring-black/20"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
                    Descripción
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl bg-[#F0F0F0] px-3.5 py-2.5 text-sm text-black outline-none transition-shadow focus:ring-2 focus:ring-black/20"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-full border border-black/15 px-5 py-2.5 text-xs font-medium text-black/70 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-full bg-black px-6 py-2.5 text-xs font-medium text-white transition-colors hover:bg-black/85 disabled:opacity-50"
                  >
                    {saving ? "Guardando..." : "Guardar"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {itemsModalOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-xl rounded-[24px] bg-white p-6 shadow-xl">
              <div className="mb-4 flex items-center justify-between gap-4 border-b border-black/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-black">
                    Ítems de la Orden #{itemsModalOrder.id}
                  </h2>
                  <p className="text-xs text-black/55">
                    {itemsModalOrder.user?.full_name || `USR-${itemsModalOrder.user_id}`}
                    {itemsModalOrder.user?.email ? ` · ${itemsModalOrder.user.email}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setItemsModalOrder(null)}
                  className="rounded-full p-2 text-black/50 hover:bg-[#F0F0F0] hover:text-black"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[60vh] divide-y divide-black/10 overflow-y-auto rounded-xl border border-black/10 bg-[#F7F7F7]">
                {itemsModalOrder.items.map((item) => {
                  const unitPrice = Number(item.unit_price);
                  const subtotal = Number.isFinite(unitPrice)
                    ? unitPrice * item.quantity
                    : 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 bg-white px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {item.product?.image_url ? (
                          <img
                            src={item.product.image_url}
                            alt={item.product.name}
                            className="h-11 w-11 shrink-0 rounded-lg border border-black/10 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-black/10 bg-[#F0EEED] text-black/40">
                            <Package className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-black">
                            {item.product?.name || `Producto #${item.product_id}`}
                          </p>
                          <p className="text-xs text-black/55">
                            {item.product?.category ? `${item.product.category} · ` : ""}
                            {item.quantity} × {formatARS(item.unit_price)}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-sm font-bold tabular-nums text-black">
                        {formatARS(subtotal)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 text-sm">
                <span className="text-black/60">
                  Total ({itemsModalOrder.items.reduce((sum, i) => sum + i.quantity, 0)} uds.)
                </span>
                <span className="font-bold tabular-nums text-black">
                  {formatARS(itemsModalOrder.total_amount)}
                </span>
              </div>
            </div>
          </div>
        )}

        {receiptModalOrder && receiptModalOrder.payment_receipt_data && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl rounded-[24px] bg-white p-6 shadow-xl">
              <div className="mb-4 flex items-center justify-between gap-4 border-b border-black/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-black">
                    Comprobante de Orden #{receiptModalOrder.id}
                  </h2>
                  <p className="text-xs text-black/55">
                    {receiptModalOrder.payment_receipt_filename || "comprobante"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={receiptModalOrder.payment_receipt_data}
                    download={receiptModalOrder.payment_receipt_filename || `comprobante-orden-${receiptModalOrder.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-black/85"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Descargar
                  </a>
                  <button
                    type="button"
                    onClick={() => setReceiptModalOrder(null)}
                    className="rounded-full p-2 text-black/50 hover:bg-[#F0F0F0] hover:text-black"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-[70vh] overflow-auto rounded-xl border border-black/10 bg-[#F7F7F7] p-3">
                {receiptModalOrder.payment_receipt_data.startsWith("data:image/") ? (
                  <img
                    src={receiptModalOrder.payment_receipt_data}
                    alt={`Comprobante orden #${receiptModalOrder.id}`}
                    className="mx-auto max-h-[60vh] rounded-lg object-contain"
                  />
                ) : receiptModalOrder.payment_receipt_data.startsWith("data:application/pdf") ? (
                  <iframe
                    src={receiptModalOrder.payment_receipt_data}
                    title={`Comprobante orden #${receiptModalOrder.id}`}
                    className="h-[60vh] w-full rounded-lg bg-white"
                  />
                ) : (
                  <div className="py-10 text-center text-xs text-black/60">
                    Vista previa no disponible para este formato. Usá el botón Descargar.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
