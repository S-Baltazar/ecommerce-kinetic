import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { extractApiError } from "../api/client";
import { fetchProducts } from "../api/products";
import { ProductCard } from "../components/ProductCard";
import { ProductCarousel } from "../components/ProductCarousel";
import type { Product } from "../types";

const CATEGORIES = [
  "Todas",
  "PCs Armadas",
  "Notebooks",
  "Sillas Gamer",
  "Procesadores",
  "Motherboards",
  "Placas de Video",
  "Memorias RAM",
  "Almacenamiento",
  "Fuentes",
  "Gabinetes y Cooling",
  "Monitores",
  "Periféricos",
];

type SortOption = "featured" | "price_asc" | "price_desc" | "name_asc";

export function Listing() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "Todas");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchProducts()
      .then((data) => setProducts(data))
      .catch((err) => setError(extractApiError(err, "No se pudo cargar el catálogo")))
      .finally(() => setLoading(false));
  }, []);

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory === "Todas") {
      nextParams.delete("category");
    } else {
      nextParams.set("category", nextCategory);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const featuredProducts = useMemo(
    () => products.filter((p) => p.stock > 0).slice(0, 12),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;

    const filtered = products.filter((p) => {
      if (category !== "Todas" && p.category !== category) return false;
      if (onlyInStock && p.stock <= 0) return false;
      const numPrice = Number(p.price);
      if (min !== null && !Number.isNaN(min) && numPrice < min) return false;
      if (max !== null && !Number.isNaN(max) && numPrice > max) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortBy === "price_asc") {
      return [...filtered].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === "price_desc") {
      return [...filtered].sort((a, b) => Number(b.price) - Number(a.price));
    }
    if (sortBy === "name_asc") {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return filtered;
  }, [products, query, category, minPrice, maxPrice, onlyInStock, sortBy]);

  const clearFilters = () => {
    setQuery("");
    setCategory("Todas");
    setMinPrice("");
    setMaxPrice("");
    setOnlyInStock(false);
    setSortBy("featured");
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] overflow-x-hidden bg-white text-black">
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-3 border-b border-black/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-black/50">
              Catálogo KINETIC
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold uppercase tracking-tight text-black sm:text-4xl">
              Todos los Productos
            </h1>
          </div>
          <p className="text-xs font-medium text-black/60 sm:text-sm">
            {loading ? "Cargando..." : `${filteredProducts.length} productos disponibles`}
          </p>
        </div>

        {/* Product Carousel */}
        {!loading && featuredProducts.length > 0 && (
          <div className="mb-8 rounded-2xl border border-black/10 bg-[#FAFAFA] p-4 sm:p-6">
            <ProductCarousel
              title="Carousel de Productos Destacados"
              subtitle="Hardware seleccionado con envío rápido y hasta 12 cuotas."
              products={featuredProducts}
            />
          </div>
        )}

        {/* Search + Mobile Filter Toggle + Sort */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar GPU, procesador, monitor, periféricos..."
              className="w-full rounded-full border border-black/15 bg-[#F8F8F8] py-2.5 pl-10 pr-4 text-sm text-black outline-none transition-colors focus:border-black focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-xs font-semibold text-black sm:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filtros
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Ordenar productos"
              className="flex-1 rounded-full border border-black/15 bg-white px-4 py-2.5 text-xs font-semibold text-black outline-none sm:flex-none sm:text-sm"
            >
              <option value="featured">Relevancia</option>
              <option value="price_asc">Menor precio</option>
              <option value="price_desc">Mayor precio</option>
              <option value="name_asc">Nombre A-Z</option>
            </select>
          </div>
        </div>

        {/* Category Pills (horizontal scroll on mobile) */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-black text-white"
                    : "border border-black/10 bg-[#F4F4F5] text-black/75 hover:bg-black/10"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Price & Stock Filters */}
        <div
          className={`mb-6 rounded-2xl border border-black/10 bg-[#FAFAFA] p-4 ${
            mobileFiltersOpen ? "block" : "hidden sm:block"
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-black/60">Precio:</span>
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Mín"
                  className="w-24 rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs outline-none focus:border-black sm:w-28"
                />
                <span className="text-xs text-black/40">—</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Máx"
                  className="w-24 rounded-full border border-black/15 bg-white px-3 py-1.5 text-xs outline-none focus:border-black sm:w-28"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-black/80">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="h-4 w-4 rounded border-black/25 accent-black"
                />
                Solo con stock
              </label>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 self-start text-xs font-semibold text-black/60 underline underline-offset-4 hover:text-black sm:self-auto"
            >
              <X className="h-3.5 w-3.5" />
              Limpiar filtros
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-[#FF3333]/30 bg-[#FF3333]/5 p-4 text-sm text-[#FF3333]">
            {error}
          </div>
        )}

        {/* Listing Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-[20px] border border-black/10 bg-black/5"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-black/10 bg-[#FAFAFA] p-10 text-center">
            <p className="text-sm font-semibold text-black">
              No encontramos productos con esos filtros.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-semibold text-white"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
