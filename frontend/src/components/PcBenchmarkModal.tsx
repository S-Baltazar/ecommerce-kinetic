import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  Gamepad2,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { extractApiError } from "../api/client";
import {
  analyzePcAgainstGame,
  fetchPopularBenchmarkGames,
  searchBenchmarkGames,
  type BenchmarkCheck,
  type BenchmarkGameSummary,
  type PcAnalyzeResponse,
  type PcBuildPayload,
} from "../api/pcTest";
import { formatARS } from "../utils/currency";

interface PcBenchmarkModalProps {
  open: boolean;
  onClose: () => void;
  build: PcBuildPayload;
  onApplyUpgrade: (slot: "cpu" | "gpu" | "ram" | "storage", productId: number) => void;
}

const STATUS_BADGE: Record<
  BenchmarkCheck["status"],
  { label: string; classes: string }
> = {
  optimal: {
    label: "Recomendado+",
    classes: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  meets_minimum: {
    label: "Cumple mínimo",
    classes: "bg-amber-100 text-amber-800 border-amber-200",
  },
  insufficient: {
    label: "No cumple",
    classes: "bg-red-100 text-red-700 border-red-200",
  },
  missing: {
    label: "Faltante",
    classes: "bg-red-100 text-red-700 border-red-200",
  },
};

export function PcBenchmarkModal({
  open,
  onClose,
  build,
  onApplyUpgrade,
}: PcBenchmarkModalProps) {
  const [popularGames, setPopularGames] = useState<BenchmarkGameSummary[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<BenchmarkGameSummary[]>([]);
  const [searching, setSearching] = useState(false);

  const [selectedGame, setSelectedGame] = useState<{
    name: string;
    app_id: number | null;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<PcAnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appliedProductIds, setAppliedProductIds] = useState<number[]>([]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchPopularBenchmarkGames()
      .then((games) => {
        if (active) setPopularGames(games);
      })
      .catch(() => {
        // ignore if unavailable
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Re-run analysis automatically when build changes (e.g. after applying an upgrade)
  useEffect(() => {
    if (!open || !selectedGame) return;
    runAnalysis(selectedGame.name, selectedGame.app_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build.cpu_id,
    build.gpu_id,
    build.ram_id,
    build.psu_id,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    JSON.stringify(build.storage_ids ?? []),
  ]);

  const runAnalysis = async (gameName: string, appId: number | null) => {
    setSelectedGame({ name: gameName, app_id: appId });
    setAnalyzing(true);
    setError(null);
    try {
      const res = await analyzePcAgainstGame({
        game_query: gameName,
        steam_app_id: appId ?? undefined,
        build,
      });
      setAnalysis(res);
    } catch (err) {
      setError(extractApiError(err, "No se pudo analizar el juego contra tu PC."));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    try {
      const results = await searchBenchmarkGames(q);
      setSearchResults(results);
      if (results.length === 0) {
        // Still allow direct analysis by typed game name
        await runAnalysis(q, null);
      }
    } catch (err) {
      setError(extractApiError(err, "Error al buscar juegos en Steam."));
    } finally {
      setSearching(false);
    }
  };

  const handleUpgradeClick = (slot: "cpu" | "gpu" | "ram" | "storage", productId: number) => {
    setAppliedProductIds((prev) => [...prev, productId]);
    onApplyUpgrade(slot, productId);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Probá tu PC con juegos de Steam"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-black/15 bg-white text-black shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/10 bg-[#07090f] px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-400/15 text-cyan-300">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold uppercase tracking-tight">
                PROBÁ TU PC
              </h2>
              <p className="text-xs text-white/70">
                Conectado a Steam Store API, Steam Reviews y Metacritic para comparar requisitos mínimos y recomendados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-full border border-white/15 bg-white/10 p-2 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Buscador de juegos */}
          <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscá cualquier juego en Steam (ej: Cyberpunk 2077, Counter-Strike 2, Elden Ring...)"
                className="w-full rounded-full border border-black/15 bg-[#F7F7F7] py-2.5 pl-10 pr-4 text-sm text-black placeholder:text-black/45 focus:border-black focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchTerm.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black/85 disabled:bg-black/25"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Buscar juego
            </button>
          </form>

          {/* Resultados de búsqueda */}
          {searchResults.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-black/50">
                Resultados encontrados
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {searchResults.map((game) => (
                  <button
                    key={`${game.app_id ?? game.name}`}
                    type="button"
                    onClick={() => {
                      setSearchResults([]);
                      runAnalysis(game.name, game.app_id);
                    }}
                    className="flex items-center gap-3 rounded-2xl border border-black/10 bg-[#F9F9F9] p-2.5 text-left transition-colors hover:border-black hover:bg-white"
                  >
                    {game.header_image ? (
                      <img
                        src={game.header_image}
                        alt={game.name}
                        className="h-11 w-20 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-20 shrink-0 items-center justify-center rounded-lg bg-black/5">
                        <Gamepad2 className="h-4 w-4 text-black/40" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-black">{game.name}</p>
                      <p className="truncate text-[10px] text-black/55">{game.source}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Juegos Populares */}
          {popularGames.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-black/50">
                Títulos populares para probar al instante
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {popularGames.map((g) => {
                  const active = selectedGame?.name === g.name;
                  return (
                    <button
                      key={g.name}
                      type="button"
                      onClick={() => {
                        setSearchResults([]);
                        runAnalysis(g.name, g.app_id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? "border-black bg-black text-white shadow-sm"
                          : "border-black/15 bg-[#F7F7F7] text-black hover:border-black/40 hover:bg-white"
                      }`}
                    >
                      <Gamepad2 className="h-3.5 w-3.5" />
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {analyzing && (
            <div className="mt-8 flex flex-col items-center justify-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-black" />
              <p className="mt-3 text-sm font-semibold text-black">
                Consultando requisitos en Steam y analizando tu PC...
              </p>
              <p className="mt-1 text-xs text-black/55">
                Comparando CPU, GPU, VRAM, RAM y almacenamiento.
              </p>
            </div>
          )}

          {!analyzing && !analysis && !error && (
            <div className="mt-8 rounded-3xl border border-dashed border-black/15 bg-[#FAFAFA] p-10 text-center">
              <Gamepad2 className="mx-auto h-10 w-10 text-black/30" />
              <p className="mt-3 font-display text-base font-bold text-black">
                Elegí un juego arriba para testear tu PC armada
              </p>
              <p className="mt-1 text-xs text-black/60">
                Vamos a verificar si cumple los requisitos mínimos de Steam y recomendarte mejoras si hace falta.
              </p>
            </div>
          )}

          {/* Resultado del análisis */}
          {!analyzing && analysis && (
            <div className="mt-6 space-y-6">
              {/* Info del juego + Reviews */}
              <div className="flex flex-col gap-4 rounded-2xl border border-black/10 bg-[#F9F9F9] p-4 sm:flex-row sm:items-center">
                {analysis.game.header_image && (
                  <img
                    src={analysis.game.header_image}
                    alt={analysis.game.name}
                    className="h-24 w-44 shrink-0 rounded-xl object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-extrabold text-black">
                      {analysis.game.name}
                    </h3>
                    <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-[10px] font-semibold text-black/65">
                      {analysis.game.source}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    {analysis.game.metacritic_score !== null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                        <Star className="h-3 w-3 fill-emerald-600 text-emerald-600" />
                        Metacritic: {analysis.game.metacritic_score}/100
                      </span>
                    )}
                    {analysis.game.steam_review_desc && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 font-semibold text-blue-800">
                        Reviews Steam: {analysis.game.steam_review_desc}
                        {analysis.game.steam_positive_pct !== null &&
                          ` (${analysis.game.steam_positive_pct}%)`}
                      </span>
                    )}
                    {analysis.game.steam_url && (
                      <a
                        href={analysis.game.steam_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-black/70 underline hover:text-black"
                      >
                        Ver en Steam
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Veredicto general */}
              <div
                className={`rounded-2xl border p-5 ${
                  analysis.verdict === "EXCELENTE"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : analysis.verdict === "APTO_MINIMO"
                      ? "border-amber-300 bg-amber-50 text-amber-950"
                      : "border-red-300 bg-red-50 text-red-950"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {analysis.verdict === "EXCELENTE" ? (
                      <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                    ) : analysis.verdict === "APTO_MINIMO" ? (
                      <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
                    ) : (
                      <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                    )}
                    <div>
                      <p className="font-display text-lg font-extrabold uppercase">
                        {analysis.verdict_title}
                      </p>
                      <p className="mt-0.5 text-xs opacity-85">{analysis.verdict_summary}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
                      Rendimiento estimado 1080p
                    </p>
                    <p className="font-mono text-sm font-extrabold">
                      {analysis.estimated_fps_1080p}
                    </p>
                  </div>
                </div>
              </div>

              {/* Comparativa por componente */}
              <div>
                <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-black">
                  Análisis componente por componente
                </h4>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {analysis.checks.map((chk) => {
                    const badge = STATUS_BADGE[chk.status];
                    const isBad = chk.status === "insufficient" || chk.status === "missing";
                    return (
                      <div
                        key={chk.slot}
                        className={`rounded-2xl border p-4 ${
                          isBad ? "border-red-200 bg-red-50/50" : "border-black/10 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-black/70">
                            {chk.component}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.classes}`}
                          >
                            {isBad ? (
                              <XCircle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-2 text-xs font-bold text-black">
                          Tu PC: <span className="font-semibold">{chk.user_value}</span>
                        </p>
                        <p className="mt-1 text-[11px] text-black/65">
                          Mínimo: {chk.required_min}
                        </p>
                        {chk.required_rec && (
                          <p className="mt-0.5 text-[11px] text-black/50">
                            Recomendado: {chk.required_rec}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sugerencias de cambio de componentes */}
              {analysis.suggestions.length > 0 && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-amber-700" />
                    <h4 className="font-display text-base font-extrabold uppercase text-amber-950">
                      Sugerencias para mejorar tu PC y cumplir los requisitos
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-amber-900/85">
                    Seleccionamos componentes compatibles con tu armado actual y con stock disponible en KINETIC:
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {analysis.suggestions.map((sug) => {
                      const alreadyApplied = appliedProductIds.includes(sug.product_id);
                      return (
                        <div
                          key={`${sug.slot}-${sug.product_id}`}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-black/10 bg-white p-4"
                        >
                          <div className="flex items-start gap-3">
                            {sug.image_url && (
                              <img
                                src={sug.image_url}
                                alt={sug.name}
                                className="h-14 w-14 shrink-0 rounded-xl border border-black/10 object-contain p-1"
                              />
                            )}
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-black/50">
                                {sug.category}
                              </span>
                              <p className="text-xs font-bold text-black">{sug.name}</p>
                              <p className="mt-1 text-[11px] text-black/65">{sug.reason}</p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-black/5 pt-3">
                            <span className="font-mono text-sm font-extrabold text-black">
                              {formatARS(sug.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpgradeClick(sug.slot, sug.product_id)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                alreadyApplied
                                  ? "bg-emerald-600 text-white"
                                  : "bg-black text-white hover:bg-black/85"
                              }`}
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                              {alreadyApplied ? "Aplicado" : "Cambiar componente"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
