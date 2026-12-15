import { useEffect, useState, type ChangeEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { extractApiError } from "../api/client";
import { createOrder } from "../api/orders";
import {
  confirmMercadoPagoReturn,
  processCheckoutPayment,
  type CheckoutPaymentResponse,
  type PaymentMethod,
} from "../api/payments";
import { useCart } from "../context/CartContext";
import {
  computeCouponDiscount,
  findValidCoupon,
  type StoreCoupon,
} from "../utils/coupons";
import { calcListPrice, formatARS } from "../utils/currency";

const INSTALLMENT_OPTIONS = [1, 3, 6, 9, 12] as const;
const TRANSFER_ALIAS = "SOBRA.MOLETA.ARQ";
const MAX_RECEIPT_BYTES = 4 * 1024 * 1024;

export function Cart() {
  const { items, total, loading, updateQuantity, removeItem, clearCart, refreshCart } =
    useCart();
  const [searchParams, setSearchParams] = useSearchParams();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mercadopago");
  const [installments, setInstallments] = useState<number>(6);
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [receiptFilename, setReceiptFilename] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<string | null>(null);
  const [aliasCopied, setAliasCopied] = useState(false);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<StoreCoupon | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentResult, setPaymentResult] = useState<CheckoutPaymentResponse | null>(null);

  useEffect(() => {
    const mpStatus = searchParams.get("payment") || searchParams.get("collection_status");
    const mpOrderId = Number(
      searchParams.get("order_id") || searchParams.get("external_reference")
    );
    const mpPaymentId = searchParams.get("payment_id") || searchParams.get("collection_id");
    if (!mpStatus || !mpOrderId) return;

    if (mpStatus === "approved") {
      confirmMercadoPagoReturn(mpOrderId, mpStatus, mpPaymentId).catch(() => {});
      setPaymentResult({
        mode: "mercadopago_live",
        order_id: mpOrderId,
        order_status: "paid",
        payment_method: "mercadopago",
        installments: 1,
        total_charged: "0",
        installment_amount: "0",
        checkout_url: null,
        preference_id: null,
        transfer_alias: null,
        message: "¡Pago aprobado por Mercado Pago! Tu pedido ya quedó registrado como pagado.",
      });
    } else if (mpStatus === "pending" || mpStatus === "in_process") {
      setPaymentResult({
        mode: "mercadopago_live",
        order_id: mpOrderId,
        order_status: "pending",
        payment_method: "mercadopago",
        installments: 1,
        total_charged: "0",
        installment_amount: "0",
        checkout_url: null,
        preference_id: null,
        transfer_alias: null,
        message: "Pago pendiente de acreditación en Mercado Pago.",
      });
    } else if (mpStatus === "failure" || mpStatus === "rejected") {
      setError("El pago en Mercado Pago fue cancelado o rechazado. Podés intentar nuevamente.");
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleUpdateQty = async (productId: number, newQty: number) => {
    setError(null);
    try {
      await updateQuantity(productId, newQty);
    } catch (err) {
      setError(extractApiError(err, "No se pudo actualizar la cantidad"));
    }
  };

  const transferTotal = Number(total) || 0;
  const listTotal = calcListPrice(transferTotal);
  const baseActiveTotal = paymentMethod === "transfer" ? transferTotal : listTotal;
  const discountAmount = computeCouponDiscount(appliedCoupon, baseActiveTotal);
  const activeTotal = Math.max(0, baseActiveTotal - discountAmount);
  const perInstallment =
    paymentMethod === "transfer" ? activeTotal : Math.round(activeTotal / installments);

  const handleApplyCoupon = () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    const found = findValidCoupon(clean);
    if (!found) {
      setCouponFeedback("Código inválido o expirado.");
      return;
    }
    setAppliedCoupon(found);
    setCouponInput("");
    setCouponFeedback(`Cupón ${found.code} aplicado: ${found.description}.`);
  };

  const handleReceiptChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_RECEIPT_BYTES) {
      setError("El comprobante no puede superar los 4 MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setReceiptFilename(file.name);
        setReceiptData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyAlias = async () => {
    try {
      await navigator.clipboard.writeText(TRANSFER_ALIAS);
      setAliasCopied(true);
      setTimeout(() => setAliasCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const handleCheckout = async () => {
    setError(null);
    setPaymentResult(null);

    const whatsappDigits = whatsappNumber.replace(/\D/g, "");
    if (whatsappDigits.length < 6) {
      setError("Ingresá un número de WhatsApp de contacto válido (mínimo 6 dígitos).");
      return;
    }

    if (paymentMethod === "transfer" && !receiptData) {
      setError("Adjuntá la captura o documento del comprobante de transferencia.");
      return;
    }

    let cardBrand: string | undefined;
    let cardLast4: string | undefined;
    if (paymentMethod === "card") {
      const digits = cardNumber.replace(/\D/g, "");
      if (digits.length < 12 || !cardHolder.trim() || !cardExpiry.trim() || cardCvv.trim().length < 3) {
        setError("Completa los datos de tu tarjeta para procesar el pago.");
        return;
      }
      cardLast4 = digits.slice(-4);
      cardBrand = digits.startsWith("5")
        ? "Mastercard"
        : digits.startsWith("3")
          ? "Amex"
          : "Visa";
    }

    setConfirming(true);
    try {
      const order = await createOrder({ whatsapp_number: whatsappNumber.trim() });
      const payRes = await processCheckoutPayment({
        order_id: order.id,
        payment_method: paymentMethod,
        installments: paymentMethod === "transfer" ? 1 : installments,
        card_last4: cardLast4,
        card_brand: cardBrand,
        transfer_receipt_filename:
          paymentMethod === "transfer" ? (receiptFilename ?? undefined) : undefined,
        transfer_receipt_data:
          paymentMethod === "transfer" ? (receiptData ?? undefined) : undefined,
      });

      await refreshCart();

      if (payRes.checkout_url) {
        window.location.href = payRes.checkout_url;
        return;
      }
      setPaymentResult(payRes);
      setCardNumber("");
      setCardCvv("");
      setReceiptFilename(null);
      setReceiptData(null);
    } catch (err) {
      setError(extractApiError(err, "No se pudo procesar el pago"));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white text-black">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-black/10 pb-5">
          <h1 className="font-display text-3xl font-bold uppercase tracking-tight text-black">
            TU CARRITO
          </h1>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => clearCart()}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2 text-xs font-medium text-black/70 transition-colors hover:border-[#FF3333]/30 hover:bg-[#FF3333]/5 hover:text-[#FF3333]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Vaciar carrito
            </button>
          )}
        </div>

        {error && (
          <div className="mb-6 rounded-[20px] border border-[#FF3333]/20 bg-[#FF3333]/10 p-4 text-xs font-medium text-[#FF3333]">
            {error}
          </div>
        )}

        {paymentResult && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-emerald-500/25 bg-emerald-500/10 p-5 text-sm text-emerald-950">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <p className="font-display text-lg font-bold">
                  Orden #{paymentResult.order_id} ·{" "}
                  {paymentResult.order_status === "paid"
                    ? "Pago aprobado"
                    : "Orden en espera de aprobación"}
                </p>
                <p className="mt-0.5 text-xs text-emerald-900">{paymentResult.message}</p>
                {Number(paymentResult.total_charged) > 0 && (
                  <p className="mt-1 text-xs font-semibold text-emerald-800">
                    Total: {formatARS(paymentResult.total_charged)}
                    {paymentResult.installments > 1
                      ? ` (${paymentResult.installments} cuotas de ${formatARS(paymentResult.installment_amount)})`
                      : ""}
                    {paymentResult.transfer_alias ? ` · Alias: ${paymentResult.transfer_alias}` : ""}
                  </p>
                )}
              </div>
            </div>
            <Link
              to="/account?tab=orders"
              className="rounded-full bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Ver en Mis Pedidos
            </Link>
          </div>
        )}

        {loading ? (
          <div className="py-12 text-xs font-medium uppercase tracking-widest text-black/50">
            Sincronizando carrito...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[20px] border border-black/10 bg-white p-12 text-center">
            <ShoppingBag className="mx-auto h-8 w-8 text-black/30" />
            <p className="mt-3 text-sm text-black/60">Tu carrito está vacío.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                to="/shop"
                className="inline-block rounded-full bg-black px-6 py-2.5 text-xs font-medium text-white transition-colors hover:bg-black/85"
              >
                Explorar catálogo
              </Link>
              <Link
                to="/account?tab=orders"
                className="inline-block rounded-full border border-black/15 px-6 py-2.5 text-xs font-medium text-black/75 transition-colors hover:border-black hover:text-black"
              >
                Ver mis pedidos
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
            <div className="h-fit divide-y divide-black/10 rounded-[20px] border border-black/10 bg-white">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-white p-1.5">
                      {item.product.image_url ? (
                        <img
                          src={item.product.image_url}
                          alt={item.product.name}
                          className="h-full w-full object-contain"
                        />
                      ) : null}
                    </div>
                    <div>
                      <Link
                        to={`/products/${item.product_id}`}
                        className="font-display text-base font-bold text-black hover:underline"
                      >
                        {item.product.name}
                      </Link>
                      <p className="mt-1 text-xs text-black/60">
                        {formatARS(item.product.price)} c/u
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="flex items-center rounded-full bg-[#F0F0F0] px-1">
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.product_id, item.quantity - 1)}
                        className="p-2 text-black/70 transition-colors hover:text-black"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums text-black">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= item.product.stock}
                        onClick={() => handleUpdateQty(item.product_id, item.quantity + 1)}
                        className="p-2 text-black/70 transition-colors hover:text-black disabled:opacity-30"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="w-28 text-right text-sm font-bold tabular-nums text-black">
                      {formatARS(item.subtotal)}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeItem(item.product_id)}
                      aria-label="Eliminar producto"
                      className="rounded-full p-2 text-[#FF3333] transition-colors hover:bg-[#FF3333]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pasarela de Pago y Resumen */}
            <aside className="h-fit rounded-[20px] border border-black/10 bg-white p-6">
              <h2 className="font-display text-xl font-bold text-black">
                Pasarela de Pago
              </h2>
              <p className="mt-1 text-xs text-black/55">
                Elegí cómo querés abonar tu pedido.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("mercadopago")}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-semibold transition-all ${
                    paymentMethod === "mercadopago"
                      ? "border-[#009ee3] bg-[#009ee3]/10 text-[#007eb5]"
                      : "border-black/10 text-black/70 hover:border-black/30"
                  }`}
                >
                  <Wallet className="h-4 w-4" />
                  <span>Mercado Pago</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("card")}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-semibold transition-all ${
                    paymentMethod === "card"
                      ? "border-black bg-black text-white"
                      : "border-black/10 text-black/70 hover:border-black/30"
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Tarjeta</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("transfer")}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs font-semibold transition-all ${
                    paymentMethod === "transfer"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                      : "border-black/10 text-black/70 hover:border-black/30"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  <span>Transferencia</span>
                </button>
              </div>

              {/* Selector de cuotas para Mercado Pago y Tarjeta */}
              {paymentMethod !== "transfer" && (
                <div className="mt-4 rounded-xl bg-[#F7F7F7] p-3.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-black/55">
                    Plan de cuotas
                  </label>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {INSTALLMENT_OPTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setInstallments(q)}
                        className={`rounded-lg py-1.5 font-mono text-xs font-bold transition-colors ${
                          installments === q
                            ? "bg-black text-white"
                            : "border border-black/10 bg-white text-black/75 hover:border-black"
                        }`}
                      >
                        {q}x
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-black/65">
                    {installments} cuota(s) de{" "}
                    <strong className="font-mono text-black">
                      {formatARS(perInstallment)}
                    </strong>
                  </p>
                </div>
              )}

              {/* Formulario de tarjeta */}
              {paymentMethod === "card" && (
                <div className="mt-4 space-y-2.5 rounded-xl border border-black/10 p-3.5">
                  <input
                    type="text"
                    placeholder="Número de tarjeta (ej: 4509 9535 ...)"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    maxLength={19}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-xs outline-none focus:border-black"
                  />
                  <input
                    type="text"
                    placeholder="Nombre y apellido del titular"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-xs outline-none focus:border-black"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="MM/AA"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      maxLength={5}
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-xs outline-none focus:border-black"
                    />
                    <input
                      type="password"
                      placeholder="CVV"
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      maxLength={4}
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-xs outline-none focus:border-black"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === "mercadopago" && (
                <div className="mt-4 rounded-xl border border-[#009ee3]/25 bg-[#009ee3]/5 p-3.5 text-xs text-[#005f8a]">
                  Conectado con la API de <strong>Mercado Pago Checkout Pro</strong>. Podés pagar con dinero en cuenta, débito o crédito en hasta 12 cuotas.
                </div>
              )}

              {paymentMethod === "transfer" && (
                <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                  <p>
                    Mantenés el <strong>Precio Especial Transferencia</strong> sin recargos.
                    Transferí al siguiente alias y adjuntá el comprobante:
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                        Alias de transferencia
                      </span>
                      <span className="font-mono text-sm font-bold text-black">
                        {TRANSFER_ALIAS}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyAlias}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800"
                    >
                      <Copy className="h-3 w-3" />
                      {aliasCopied ? "Copiado" : "Copiar"}
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                      Comprobante / Captura de pago *
                    </label>
                    {receiptFilename ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-emerald-700" />
                          <span className="truncate font-medium text-black">{receiptFilename}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptFilename(null);
                            setReceiptData(null);
                          }}
                          className="rounded-full p-1 text-black/60 hover:bg-black/5 hover:text-black"
                          aria-label="Quitar comprobante"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-emerald-400 bg-white/80 px-3 py-2.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-white">
                        <Upload className="h-4 w-4" />
                        <span>Subir captura o PDF (máx. 4 MB)</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={handleReceiptChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-black/10 bg-[#F7F7F7] p-3.5">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-black/55">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp de contacto *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="Ej: +54 9 11 1234-5678"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-xs outline-none focus:border-black"
                />
                <p className="mt-1 text-[11px] text-black/50">
                  Lo usamos para coordinar el envío y confirmar tu pago.
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-black/10 bg-[#F7F7F7] p-3.5">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-black/55">
                  <Tag className="h-3.5 w-3.5" />
                  Código de descuento / Gift Card
                </label>
                {appliedCoupon ? (
                  <div className="mt-2 flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <div>
                      <span className="font-mono font-bold">{appliedCoupon.code}</span>
                      <span className="ml-2 text-[11px]">({appliedCoupon.description})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponFeedback(null);
                      }}
                      aria-label="Quitar cupón"
                      className="rounded-full p-1 text-emerald-700 hover:bg-emerald-200/60"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      placeholder="Ej: NAVIDAD10, GIFT25000"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs uppercase outline-none focus:border-black"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="rounded-lg bg-black px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-black/85"
                    >
                      Aplicar
                    </button>
                  </div>
                )}
                {couponFeedback && !appliedCoupon && (
                  <p className="mt-1.5 text-[11px] font-medium text-red-600">{couponFeedback}</p>
                )}
              </div>

              <div className="mt-5 space-y-2 border-t border-black/10 pt-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-black/60">Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums text-black">
                    {formatARS(baseActiveTotal)}
                  </span>
                </div>
                {discountAmount > 0 && appliedCoupon && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Descuento ({appliedCoupon.code})</span>
                    <span className="font-mono font-semibold tabular-nums">
                      -{formatARS(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-black/60">Envío</span>
                  <span className="font-medium text-emerald-700">Gratis</span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-base font-medium text-black">Total a pagar</span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-black">
                    {formatARS(activeTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={confirming}
                onClick={handleCheckout}
                className={`mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                  paymentMethod === "mercadopago"
                    ? "bg-[#009ee3] hover:bg-[#008ac7]"
                    : "bg-black hover:bg-black/85"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                {confirming
                  ? "Procesando pago..."
                  : paymentMethod === "mercadopago"
                    ? "Pagar con Mercado Pago"
                    : paymentMethod === "card"
                      ? `Pagar ${installments}x ${formatARS(perInstallment)}`
                      : "Confirmar compra por Transferencia"}
              </button>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
