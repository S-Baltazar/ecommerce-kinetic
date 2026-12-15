import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { extractApiError } from "../api/client";
import { GoogleSignInButton } from "../components/GoogleSignInButton";
import { useAuth } from "../context/AuthContext";

export function Register() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const getReturnTarget = () => {
    const stateFrom = (location.state as { from?: string } | null)?.from;
    const storedFrom = sessionStorage.getItem("kinetic_auth_return");
    if (storedFrom) sessionStorage.removeItem("kinetic_auth_return");
    const target = stateFrom || storedFrom;
    if (target && target !== "/" && target !== "/login" && target !== "/register") {
      return target;
    }
    return "/shop";
  };

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email, password, fullName);
      navigate(getReturnTarget(), { replace: true });
    } catch (err) {
      setError(extractApiError(err, "No se pudo completar el registro"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle(credential);
      navigate(getReturnTarget(), { replace: true });
    } catch (err) {
      setError(extractApiError(err, "No se pudo registrar con Google"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-white px-4 py-12 text-black">
      <main className="w-full max-w-md rounded-[20px] border border-black/10 bg-white p-8 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-widest text-black/50">
          Nueva cuenta
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold uppercase tracking-tight text-black">
          Crear cuenta
        </h1>

        {error && (
          <div className="mt-5 rounded-2xl border border-[#FF3333]/20 bg-[#FF3333]/10 p-3.5 text-xs font-medium text-[#FF3333]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
              Nombre completo
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ada Lovelace"
              className="w-full rounded-full bg-[#F0F0F0] px-4 py-3 text-sm text-black placeholder:text-black/40 outline-none transition-shadow focus:ring-2 focus:ring-black/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ada@example.com"
              className="w-full rounded-full bg-[#F0F0F0] px-4 py-3 text-sm text-black placeholder:text-black/40 outline-none transition-shadow focus:ring-2 focus:ring-black/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-black/70">
              Contraseña (mín. 6 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={6}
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
            {submitting ? "Creando cuenta..." : "Registrarme"}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-black/10" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-black/45">
            o regístrate con
          </span>
          <div className="h-px flex-1 bg-black/10" />
        </div>

        <GoogleSignInButton
          mode="signup"
          onCredential={handleGoogleCredential}
          onError={(msg) => setError(msg)}
        />

        <p className="mt-6 text-center text-xs text-black/60">
          ¿Ya tienes cuenta?{" "}
          <Link
            to="/login"
            className="font-semibold text-black underline underline-offset-4 hover:text-black/75"
          >
            Inicia sesión
          </Link>
        </p>
      </main>
    </div>
  );
}
