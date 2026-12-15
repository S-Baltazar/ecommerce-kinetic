import { useEffect, useRef, useState } from "react";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      shape?: "rectangular" | "pill" | "circle" | "square";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("No se pudo cargar Google Identity Services")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("No se pudo cargar Google Identity Services"));
    document.head.appendChild(script);
  });
}

interface GoogleSignInButtonProps {
  mode: "signin" | "signup";
  onCredential: (credential: string) => Promise<void> | void;
  onError?: (message: string) => void;
}

export function GoogleSignInButton({
  mode,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? "";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [scriptError, setScriptError] = useState(false);

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;

    loadGisScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) {
          return;
        }
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (!response.credential) {
              onErrorRef.current?.("Google no devolvió una credencial válida.");
              return;
            }
            void onCredentialRef.current(response.credential);
          },
          ux_mode: "popup",
        });

        containerRef.current.innerHTML = "";
        const width = Math.min(Math.max(containerRef.current.offsetWidth || 320, 240), 400);
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: mode === "signup" ? "signup_with" : "continue_with",
          width,
          locale: "es",
        });
      })
      .catch(() => {
        if (!cancelled) {
          setScriptError(true);
          onErrorRef.current?.("No se pudo inicializar el servicio de Google.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, mode]);

  if (!clientId) {
    return (
      <div className="rounded-2xl border border-black/10 bg-[#F0EEED]/60 px-4 py-3 text-center text-xs text-black/60">
        Inicio con Google disponible al configurar{" "}
        <code className="font-mono text-[11px] text-black">VITE_GOOGLE_CLIENT_ID</code>
      </div>
    );
  }

  if (scriptError) {
    return (
      <div className="rounded-2xl border border-[#FF3333]/20 bg-[#FF3333]/10 px-4 py-3 text-center text-xs text-[#FF3333]">
        No se pudo cargar el botón de Google.
      </div>
    );
  }

  return <div ref={containerRef} className="flex w-full justify-center" />;
}
