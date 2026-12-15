import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Send, X } from "lucide-react";
import { apiClient } from "../api/client";

function KinyMascot({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Antena */}
      <line x1="32" y1="6" x2="32" y2="14" stroke="#67E8F9" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="6" r="4" fill="#22D3EE" />
      {/* Orejeras / auriculares */}
      <rect x="6" y="26" width="7" height="16" rx="3.5" fill="#22D3EE" />
      <rect x="51" y="26" width="7" height="16" rx="3.5" fill="#22D3EE" />
      {/* Cabeza redondeada */}
      <rect x="11" y="14" width="42" height="38" rx="16" fill="#18181B" stroke="#67E8F9" strokeWidth="2.5" />
      {/* Visor */}
      <rect x="17" y="22" width="30" height="17" rx="8.5" fill="#090D16" />
      {/* Ojos amigables */}
      <circle cx="26" cy="30" r="3.5" fill="#67E8F9" />
      <circle cx="38" cy="30" r="3.5" fill="#67E8F9" />
      <circle cx="27" cy="29" r="1.2" fill="#FFFFFF" />
      <circle cx="39" cy="29" r="1.2" fill="#FFFFFF" />
      {/* Sonrisa */}
      <path
        d="M25 43C27 46 37 46 39 43"
        stroke="#FDE047"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface ChatProductRef {
  id: number;
  name: string;
  price: string;
  category: string;
}

interface ChatSourceRef {
  manual_id: string;
  title: string;
  category: string;
  section: string;
  source: string;
  score: number;
}

interface ChatQuoteItem {
  id: number;
  name: string;
  category: string;
  unit_price_formatted: string;
}

interface ChatQuote {
  success: boolean;
  items: ChatQuoteItem[];
  subtotal_formatted: string;
  coupon_applied?: string | null;
  discount_formatted?: string;
  shipping_formatted: string;
  transfer_total_formatted: string;
  installments: number;
  monthly_installment_formatted: string;
}

interface AgentTrace {
  tier: string;
  provider: string;
  model: string;
  tools_used: string[];
  guardrail: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  products?: ChatProductRef[];
  quote?: ChatQuote | null;
  sources?: ChatSourceRef[];
  agent_trace?: AgentTrace | null;
}

const QUICK_PROMPTS = [
  "Cotizame una PC Gamer hasta $1.500.000",
  "Detalles técnicos y fuente de la RTX 5060",
  "¿Qué placas de video tienen?",
  "¿Cómo funciona Armá tu PC?",
];

export function AiChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "¡Hola! Soy Kiny, tu compañero de hardware en KINETIC. Preguntame por placas de video, compatibilidad para Armá tu PC, cuotas con Mercado Pago o envíos.",
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const { data } = await apiClient.post<{
        reply: string;
        products: ChatProductRef[];
        quote?: ChatQuote | null;
        sources?: ChatSourceRef[];
        agent_trace?: AgentTrace | null;
      }>("/chat", { message: clean });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply,
          products: data.products,
          quote: data.quote,
          sources: data.sources,
          agent_trace: data.agent_trace,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "No pude conectarme con el asistente en este momento. Probá nuevamente en unos segundos.",
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      }, 50);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <div className="relative flex flex-col items-end">
      {open && (
        <div
          role="dialog"
          aria-label="Chat con Kiny"
          className="mb-3 flex h-[70vh] max-h-[450px] w-[calc(100vw-1.5rem)] max-w-[360px] flex-col overflow-hidden rounded-2xl border border-black/15 bg-white text-black shadow-2xl sm:w-[380px]"
        >
          <div className="flex items-center justify-between bg-black px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
                <KinyMascot className="h-7 w-7" />
              </span>
              <div>
                <p className="font-display text-sm font-bold tracking-wide">
                  Kiny
                </p>
                <p className="text-[11px] text-cyan-200/90">Tu guía gamer de KINETIC</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar chat"
              className="rounded-full p-1 text-white/70 hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F7F7F7] p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-black text-white"
                      : "border border-black/10 bg-white text-black/85"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.agent_trace && (
                  <div className="mt-1 flex flex-wrap items-center gap-1 px-1 text-[9px] text-black/45">
                    <span className="rounded bg-black/5 px-1.5 py-0.5 font-mono">
                      {msg.agent_trace.tier === "planner" ? "Planner AI" : "Frontdesk"} · {msg.agent_trace.model}
                    </span>
                    {msg.agent_trace.tools_used.length > 0 && (
                      <span className="rounded bg-cyan-50 px-1.5 py-0.5 font-mono text-cyan-800">
                        Tools: {msg.agent_trace.tools_used.join(", ")}
                      </span>
                    )}
                  </div>
                )}

                {msg.quote && msg.quote.success && (
                  <div className="mt-2 w-[92%] rounded-xl border border-emerald-500/30 bg-emerald-50/60 p-2.5 text-[11px] text-black">
                    <div className="mb-1.5 flex items-center justify-between font-bold text-emerald-900">
                      <span>Cotización KINETIC</span>
                      <span>{msg.quote.transfer_total_formatted}</span>
                    </div>
                    <div className="space-y-1 border-y border-emerald-500/20 py-1.5 text-[10px]">
                      {msg.quote.items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2">
                          <span className="truncate text-black/80">{item.name}</span>
                          <span className="shrink-0 font-mono font-semibold">{item.unit_price_formatted}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-1.5 space-y-0.5 text-[10px] text-black/70">
                      {msg.quote.coupon_applied && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Cupón {msg.quote.coupon_applied}</span>
                          <span>-{msg.quote.discount_formatted}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>Envío</span>
                        <span>{msg.quote.shipping_formatted}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-black">
                        <span>{msg.quote.installments} cuotas sin interés</span>
                        <span>{msg.quote.monthly_installment_formatted}/mes</span>
                      </div>
                    </div>
                  </div>
                )}

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-1.5 flex w-[92%] flex-wrap gap-1">
                    {msg.sources.map((src) => (
                      <span
                        key={`${src.manual_id}-${src.section}`}
                        className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[9px] font-medium text-indigo-800"
                        title={src.source}
                      >
                        Manual RAG: {src.section}
                      </span>
                    ))}
                  </div>
                )}

                {msg.products && msg.products.length > 0 && (
                  <div className="mt-2 w-[90%] space-y-1.5">
                    {msg.products.map((prod) => (
                      <Link
                        key={prod.id}
                        to={`/products/${prod.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] transition-colors hover:border-black"
                      >
                        <span className="truncate font-semibold text-black">{prod.name}</span>
                        <span className="shrink-0 font-mono font-bold text-emerald-700">
                          {prod.price}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="inline-block rounded-2xl border border-black/10 bg-white px-3.5 py-2 text-xs text-black/50">
                Pensando...
              </div>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-black/10 bg-white px-3 py-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendPrompt(q)}
                className="shrink-0 rounded-full border border-black/10 bg-[#F7F7F7] px-2.5 py-1 text-[10px] font-medium text-black/75 hover:border-black hover:text-black"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-black/10 bg-white p-2.5"
          >
            <input
              type="text"
              placeholder="Escribí tu consulta..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="min-w-0 flex-1 rounded-full bg-[#F0F0F0] px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-black/20"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Enviar mensaje"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-white transition-colors hover:bg-black/85 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Hablar con Kiny"
        title="Hablar con Kiny"
        className="flex items-center gap-2.5 rounded-full border border-cyan-400/30 bg-black px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-black/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-black/90"
      >
        <KinyMascot className="h-7 w-7 shrink-0" />
        <span>Kiny</span>
      </button>
    </div>
  );
}
