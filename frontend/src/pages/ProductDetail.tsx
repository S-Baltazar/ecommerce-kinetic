import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Minus, Plus, ShoppingBag, Star } from "lucide-react";
import { extractApiError } from "../api/client";
import { fetchProductById, fetchProducts } from "../api/products";
import { ProductCarousel } from "../components/ProductCarousel";
import { useAuth } from "../context/AuthContext";
import { PENDING_CART_ITEM_KEY, useCart } from "../context/CartContext";
import type { Product } from "../types";
import { calcListPrice, formatARS } from "../utils/currency";

export function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { addItem } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    fetchProductById(Number(id))
      .then((data) => {
        setProduct(data);
        setQuantity(data.stock > 0 ? 1 : 0);
        return fetchProducts().then((all) => {
          const sameCat = all.filter((p) => p.id !== data.id && p.category === data.category);
          const others = all.filter((p) => p.id !== data.id && p.category !== data.category);
          setRelatedProducts([...sameCat, ...others].slice(0, 12));
        });
      })
      .catch((err) => setError(extractApiError(err, "Producto no encontrado")))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAdd = async () => {
    if (!product) return;
    if (!user) {
      const returnUrl = `${location.pathname}${location.search}`;
      sessionStorage.setItem(
        PENDING_CART_ITEM_KEY,
        JSON.stringify({ productId: product.id, quantity: Math.max(1, quantity) })
      );
      sessionStorage.setItem("kinetic_auth_return", returnUrl);
      navigate("/login", { state: { from: returnUrl } });
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await addItem(product.id, quantity);
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
    } catch (err) {
      setError(extractApiError(err, "No se pudo agregar al carrito"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-white text-black">
        <main className="mx-auto max-w-6xl px-4 py-12 text-xs font-medium uppercase tracking-widest text-black/50 sm:px-6 lg:px-8">
          Cargando especificaciones...
        </main>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-white text-black">
        <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="mb-4 text-sm font-medium text-[#FF3333]">
            {error ?? "Producto no encontrado"}
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs font-medium text-black underline underline-offset-4 hover:text-black/70"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al catálogo
          </Link>
        </main>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white text-black">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/shop"
          className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-black/60 transition-colors hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al catálogo
        </Link>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          <div className="aspect-square overflow-hidden rounded-[20px] border border-black/10 bg-white">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="h-full w-full object-contain p-6"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-medium uppercase tracking-widest text-black/40">
                Sin imagen
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <span className="inline-block rounded-full bg-[#F0F0F0] px-3.5 py-1 text-xs font-medium uppercase tracking-wider text-black/70">
                {product.category}
              </span>

              <h1 className="mt-4 font-display text-3xl font-bold uppercase tracking-tight text-black sm:text-4xl">
                {product.name}
              </h1>

              <div className="mt-3 flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className="h-4 w-4 fill-[#FFC633] text-[#FFC633]"
                    />
                  ))}
                </div>
                <span className="text-sm font-medium text-black/60">4.9/5</span>
              </div>

              <div className="mt-5 rounded-2xl border border-black/10 bg-[#F7F7F7] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      Precio especial transferencia
                    </span>
                    <p className="text-3xl font-bold tabular-nums text-black">
                      {formatARS(product.price)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide tabular-nums ${
                      outOfStock
                        ? "bg-[#FF3333]/10 text-[#FF3333]"
                        : "bg-emerald-500/10 text-emerald-700"
                    }`}
                  >
                    {outOfStock ? "AGOTADO" : "DISPONIBLE"}
                  </span>
                </div>
                <p className="mt-2 border-t border-black/10 pt-2 text-xs text-black/60">
                  Precio de lista:{" "}
                  <span className="font-semibold tabular-nums text-black">
                    {formatARS(calcListPrice(product.price))}
                  </span>{" "}
                  · Hasta 12 cuotas con tarjetas bancarias · Garantía oficial y despacho en 24hs.
                </p>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-black/65">
                {product.description || "Sin descripción adicional."}
              </p>
            </div>

            <div className="mt-8 border-t border-black/10 pt-6">
              {error && (
                <p className="mb-4 rounded-2xl border border-[#FF3333]/20 bg-[#FF3333]/10 px-4 py-2.5 text-xs font-medium text-[#FF3333]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center rounded-full bg-[#F0F0F0] px-1">
                  <button
                    type="button"
                    disabled={outOfStock || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-3 text-black/70 transition-colors hover:text-black disabled:opacity-30"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold tabular-nums text-black">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || quantity >= product.stock}
                    onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                    className="p-3 text-black/70 transition-colors hover:text-black disabled:opacity-30"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock || submitting}
                  onClick={handleAdd}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-black px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-black/85 disabled:cursor-not-allowed disabled:bg-black/15 disabled:text-black/40"
                >
                  {added ? (
                    <>
                      <Check className="h-4 w-4" />
                      Agregado al carrito
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      {submitting ? "Agregando..." : "Agregar al carrito"}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <div className="mt-14 border-t border-black/10 pt-10">
            <ProductCarousel
              title="Productos relacionados"
              subtitle="Más opciones de nuestro catálogo para completar tu setup."
              products={relatedProducts}
            />
          </div>
        )}
      </main>
    </div>
  );
}
