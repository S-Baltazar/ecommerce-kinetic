import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { extractApiError } from "../api/client";
import { GoogleSignInButton } from "../components/GoogleSignInButton";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const getReturnTarget = (role: string) => {
    const stateFrom = (location.state as { from?: string } | null)?.from;
    const storedFrom = sessionStorage.getItem("kinetic_auth_return");
    if (storedFrom) sessionStorage.removeItem("kinetic_auth_return");
    const target = stateFrom || storedFrom;
    if (target && target !== "/" && target !== "/login" && target !== "/register") {
      return target;
    }
    return role === "admin" ? "/admin" : "/shop";
  };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(getReturnTarget(user.role), { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Error al iniciar sesión"));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setEmail("admin@tienda.com");
    setPassword("Admin1234!");
  };

  const handleGoogleCredential = async (credential: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginWithGoogle(credential);
      navigate(getReturnTarget(user.role), { replace: true });
    } catch (err) {
      setError(extractApiError(err, "No se pudo iniciar sesión con Google"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-white px-4 py-12 text-black">
      <main className="w-full max-w-md rounded-[20px] border border-black/10 bg-white p-8 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-widest text-black/50">
          Acceso a tu cuenta
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold uppercase tracking-tight text-black">
          Iniciar sesión
        </h1>

        {error && (
          <div className="mt-5 rounded-2xl border border-[#FF3333]/20 bg-[#FF3333]/10 p-3.5 text-xs font-medium text-[#FF3333]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="w-full rounded-full bg-[#F0F0F0] px-4 py-3 text-sm text-black placeholder:text-black/40 outline-none transition-shadow focus:ring-2 focus:ring-black/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-full bg-[#F0F0F0] px-4 py-3 text-sm text-black placeholder:text-black/40 outline-none transition-shadow focus:ring-2 focus:ring-black/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-black py-3 text-sm font-medium text-white transition-colors hover:bg-black/85 disabled:opacity-50"
          >
            {submitting ? "Validando..." : "Ingresar"}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-black/10" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-black/45">
            o continúa con
          </span>
          <div className="h-px flex-1 bg-black/10" />
        </div>

        <GoogleSignInButton
          mode="signin"
          onCredential={handleGoogleCredential}
          onError={(msg) => setError(msg)}
        />

        <div className="mt-6 border-t border-black/10 pt-5">
          <button
            type="button"
            onClick={fillDemoAdmin}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-black/15 py-2.5 text-xs font-medium text-black/80 transition-colors hover:bg-[#F0F0F0]"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Rellenar credenciales Admin Demo
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-black/60">
          ¿No tienes cuenta?{" "}
          <Link
            to="/register"
            className="font-semibold text-black underline underline-offset-4 hover:text-black/75"
          >
            Regístrate aquí
          </Link>
        </p>
      </main>
    </div>
  );
}
