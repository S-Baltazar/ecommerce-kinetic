import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Cpu,
  CreditCard,
  Gift,
  Inbox,
  LogOut,
  MapPin,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPromo, setShowPromo] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/");
  };

  const goToAccount = (tab: string) => {
    setMenuOpen(false);
    navigate(`/account?tab=${tab}`);
  };

  const goToAdmin = (tab: string) => {
    setMenuOpen(false);
    navigate(`/admin?tab=${tab}`);
  };

  return (
    <div className="sticky top-0 z-40">
      {showPromo && (
        <div className="relative bg-black px-8 py-2 text-center text-xs text-white">
          <p className="mx-auto max-w-7xl font-medium leading-snug">
            Envío gratis en compras superiores a $250.000 ·{" "}
            <span className="font-semibold text-amber-300">
              Esto es un sitio de demostración, por favor no realice ninguna compra.
            </span>
          </p>
          <button
            type="button"
            onClick={() => setShowPromo(false)}
            aria-label="Cerrar aviso"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white sm:right-6"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="border-b border-black/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <span className="font-display text-xl font-extrabold uppercase tracking-tight text-black sm:text-2xl">
              KINETIC.
            </span>
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-3">
            <div className="hidden items-center gap-2 md:flex lg:gap-4">
              <Link
                to="/shop"
                className="rounded-full px-3 py-1.5 text-sm font-medium text-black/75 transition-colors hover:bg-black/5 hover:text-black"
              >
                Inicio
              </Link>

              <Link
                to="/products"
                className="rounded-full px-3 py-1.5 text-sm font-medium text-black/75 transition-colors hover:bg-black/5 hover:text-black"
              >
                Productos
              </Link>

              <Link
                to="/arma-tu-pc"
                className="flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-black/85"
              >
                <Cpu className="h-3.5 w-3.5 text-cyan-300" />
                <span className="whitespace-nowrap">ARMA TU PC</span>
              </Link>

              {isAdmin && (
                <Link
                  to="/admin"
                  className="flex items-center gap-1.5 rounded-full border border-black/15 bg-[#F0F0F0] px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-black hover:text-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}
            </div>

            <Link
              to="/cart"
              aria-label="Carrito"
              className="relative flex items-center gap-1.5 rounded-full border border-black/10 bg-[#F0F0F0] px-2.5 py-1.5 text-sm font-medium text-black transition-colors hover:bg-black/10 sm:gap-2 sm:px-3.5"
            >
              <ShoppingBag className="h-4 w-4 text-black" />
              <span className="hidden sm:inline">Carrito</span>
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-black px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">
                {itemCount}
              </span>
            </Link>

            {user ? (
              <div
                ref={menuRef}
                className="relative flex items-center border-l border-black/10 pl-2 sm:pl-4"
              >
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-black/10 bg-[#F0F0F0] px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-black/10"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black text-[10px] font-bold uppercase text-white">
                    {user.full_name?.charAt(0) || <UserIcon className="h-3 w-3" />}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline sm:max-w-[150px]">
                    {user.full_name}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-black/60 transition-transform duration-150 ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    aria-label="Menú de usuario"
                    className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl shadow-black/10"
                  >
                    <div className="border-b border-black/10 bg-[#F7F7F7] px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-black">
                          {user.full_name}
                        </p>
                        {isAdmin && (
                          <span className="shrink-0 rounded-full bg-black px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-black/55">{user.email}</p>
                    </div>

                    <div className="p-1.5">
                      {isAdmin ? (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAdmin("orders")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Inbox className="h-4 w-4 text-black/60" />
                            Pedidos recibidos
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAdmin("products")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Package className="h-4 w-4 text-black/60" />
                            Gestión de productos
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAdmin("coupons")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Tag className="h-4 w-4 text-black/60" />
                            Cupones y Gift Cards
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAdmin("settings")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Settings className="h-4 w-4 text-black/60" />
                            Configuración de tienda
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAccount("orders")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Package className="h-4 w-4 text-black/60" />
                            Mis pedidos
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAccount("payments")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <CreditCard className="h-4 w-4 text-black/60" />
                            Pagos
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAccount("gift-cards")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Gift className="h-4 w-4 text-black/60" />
                            Tarjetas de regalo
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAccount("addresses")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <MapPin className="h-4 w-4 text-black/60" />
                            Direcciones
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => goToAccount("settings")}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0] hover:text-black"
                          >
                            <Settings className="h-4 w-4 text-black/60" />
                            Configuración
                          </button>
                        </>
                      )}
                    </div>

                    <div className="border-t border-black/10 p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#FF3333] transition-colors hover:bg-[#FF3333]/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Cerrar sesión
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 border-l border-black/10 pl-2 sm:gap-2 sm:pl-4">
                <Link
                  to="/login"
                  state={
                    location.pathname !== "/login" && location.pathname !== "/register"
                      ? { from: `${location.pathname}${location.search}` }
                      : undefined
                  }
                  className="rounded-full px-2.5 py-1.5 text-xs font-semibold text-black/80 transition-colors hover:bg-black/5 hover:text-black sm:px-3 sm:text-sm"
                >
                  Ingresar
                </Link>
                <Link
                  to="/register"
                  state={
                    location.pathname !== "/login" && location.pathname !== "/register"
                      ? { from: `${location.pathname}${location.search}` }
                      : undefined
                  }
                  className="hidden rounded-full bg-black px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-black/85 sm:inline-flex"
                >
                  Registro
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={mobileNavOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-[#F0F0F0] text-black transition-colors hover:bg-black/10 md:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-black/10 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1.5">
              <Link
                to="/shop"
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black/85 hover:bg-black/5"
              >
                Inicio
              </Link>
              <Link
                to="/products"
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-black/85 hover:bg-black/5"
              >
                Productos (Catálogo)
              </Link>
              <Link
                to="/arma-tu-pc"
                className="flex items-center gap-2 rounded-xl bg-black px-3 py-2.5 text-sm font-bold uppercase tracking-wide text-white"
              >
                <Cpu className="h-4 w-4 text-cyan-300" />
                ARMA TU PC
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="flex items-center gap-2 rounded-xl border border-black/15 bg-[#F7F7F7] px-3 py-2.5 text-sm font-semibold text-black"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Panel Admin
                </Link>
              )}
              {!user && (
                <Link
                  to="/register"
                  className="rounded-xl border border-black/15 px-3 py-2.5 text-center text-sm font-semibold text-black hover:bg-black/5"
                >
                  Crear cuenta
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
