import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, Plus, Star } from "lucide-react";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { PENDING_CART_ITEM_KEY, useCart } from "../context/CartContext";
import type { Product } from "../types";
import { calcListPrice, formatARS } from "../utils/currency";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const outOfStock = product.stock <= 0;
  const ratingValue = (4.5 + ((product.id * 7) % 5) * 0.1).toFixed(1);

  const handleAdd = async () => {
    if (!user) {
      const returnUrl = `${location.pathname}${location.search}`;
      sessionStorage.setItem(
        PENDING_CART_ITEM_KEY,
        JSON.stringify({ productId: product.id, quantity: 1 })
      );
      sessionStorage.setItem("kinetic_auth_return", returnUrl);
      navigate("/login", { state: { from: returnUrl } });
      return;
    }
    setError(null);
    setAdding(true);
    try {
      await addItem(product.id, 1);
      setAdded(true);
      setTimeout(() => setAdded(false), 1400);
    } catch (err) {
      setError(extractApiError(err, "No se pudo agregar"));
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group flex flex-col justify-between">
      <div>
        <Link
          to={`/products/${product.id}`}
          className="relative block aspect-[4/3] overflow-hidden rounded-[20px] border border-black/10 bg-white"
        >
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center font-mono text-xs uppercase tracking-widest text-black/40">
              SIN IMAGEN
            </div>
          )}

          <div className="absolute left-3 top-3">
            <span className="inline-block rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-black backdrop-blur-sm">
              {product.category}
            </span>
          </div>

          {outOfStock && (
            <div className="absolute right-3 top-3">
              <span className="inline-block rounded-full bg-[#FF3333]/10 px-3 py-1 text-[11px] font-semibold text-[#FF3333] backdrop-blur-sm">
                Sin stock
              </span>
            </div>
          )}
        </Link>

        <div className="pt-4">
          <Link
            to={`/products/${product.id}`}
            className="block font-display text-lg font-bold leading-snug text-black transition-opacity group-hover:opacity-75"
          >
            {product.name}
          </Link>

          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex items-center gap-0.5" aria-label={`Calificación ${ratingValue} de 5`}>
              {Array.from({ length: 5 }).map((_, index) => (
                <Star
                  key={index}
                  className="h-3.5 w-3.5 fill-[#FFC633] text-[#FFC633]"
                />
              ))}
            </div>
            <span className="text-xs font-medium text-black/60">
              <span className="text-black">{ratingValue}</span>/5
            </span>
          </div>

          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-black/60">
            {product.description}
          </p>

          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <p className="text-xl font-bold tabular-nums text-black">
                {formatARS(product.price)}
              </p>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Transferencia
              </span>
            </div>
            <p className="mt-0.5 text-xs tabular-nums text-black/50">
              Lista: {formatARS(calcListPrice(product.price))}
            </p>
          </div>
        </div>
      </div>

      <div className="pt-4">
        {error && (
          <p className="mb-2 text-xs font-medium text-[#FF3333]">{error}</p>
        )}
        <button
          type="button"
          disabled={outOfStock || adding}
          onClick={handleAdd}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-black/85 disabled:cursor-not-allowed disabled:bg-black/15 disabled:text-black/40"
        >
          {added ? (
            <>
              <Check className="h-4 w-4" />
              Agregado
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              {adding ? "Agregando..." : "Agregar al carrito"}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
