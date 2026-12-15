import { apiClient } from "./client";

export interface BenchmarkGameSummary {
  app_id: number | null;
  name: string;
  header_image: string;
  source: string;
  metacritic_score: number | null;
  steam_review_desc: string | null;
  genres?: string[];
}

export interface RequirementTier {
  cpu_text: string;
  gpu_text: string;
  ram_text: string;
  storage_text: string;
  os_text: string;
  cpu_score: number;
  gpu_score: number;
  ram_gb: number;
  vram_gb: number;
  storage_gb: number;
}

export interface BenchmarkCheck {
  component: string;
  slot: "cpu" | "gpu" | "ram" | "storage";
  status: "optimal" | "meets_minimum" | "insufficient" | "missing";
  user_value: string;
  required_min: string;
  required_rec: string | null;
}

export interface UpgradeSuggestion {
  slot: "cpu" | "gpu" | "ram" | "storage";
  product_id: number;
  name: string;
  price: number;
  image_url: string;
  category: string;
  priority: string;
  reason: string;
}

export interface PcAnalyzeResponse {
  game: {
    app_id: number | null;
    name: string;
    header_image: string;
    steam_url: string | null;
    metacritic_score: number | null;
    metacritic_url: string | null;
    steam_review_desc: string | null;
    steam_positive_pct: number | null;
    total_reviews: number | null;
    genres: string[];
    source: string;
    minimum: RequirementTier;
    recommended: RequirementTier | null;
  };
  build_summary: {
    cpu_name: string;
    gpu_name: string;
    ram_gb: number;
    storage_gb: number;
    psu_watts: number;
  };
  verdict: "EXCELENTE" | "APTO_MINIMO" | "NO_CUMPLE";
  verdict_title: string;
  verdict_summary: string;
  overall_score: number;
  estimated_fps_1080p: string;
  checks: BenchmarkCheck[];
  suggestions: UpgradeSuggestion[];
}

export interface PcBuildPayload {
  cpu_id?: number | null;
  motherboard_id?: number | null;
  ram_id?: number | null;
  gpu_id?: number | null;
  storage_ids?: number[];
  psu_id?: number | null;
  cpu_name?: string | null;
  motherboard_name?: string | null;
  ram_name?: string | null;
  gpu_name?: string | null;
  storage_names?: string[];
  psu_name?: string | null;
}

export async function fetchPopularBenchmarkGames(): Promise<BenchmarkGameSummary[]> {
  const { data } = await apiClient.get<BenchmarkGameSummary[]>("/pc-test/games/popular");
  return data;
}

export async function searchBenchmarkGames(query: string): Promise<BenchmarkGameSummary[]> {
  const { data } = await apiClient.get<BenchmarkGameSummary[]>("/pc-test/games/search", {
    params: { q: query },
  });
  return data;
}

export async function analyzePcAgainstGame(params: {
  game_query?: string;
  steam_app_id?: number | null;
  build: PcBuildPayload;
}): Promise<PcAnalyzeResponse> {
  const { data } = await apiClient.post<PcAnalyzeResponse>("/pc-test/analyze", params);
  return data;
}
