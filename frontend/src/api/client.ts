import axios from "axios";
import { demoAdapter } from "./demoAdapter";

export const TOKEN_STORAGE_KEY = "kinetic_access_token";
export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

const resolvedBaseUrl =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:8000");

export const apiClient = axios.create({
  baseURL: resolvedBaseUrl,
  withCredentials: !IS_DEMO_MODE,
  adapter: IS_DEMO_MODE ? demoAdapter : undefined,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(err: unknown, fallback = "Ocurrió un error inesperado"): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((d: { msg?: string; loc?: unknown[] }) => d.msg ?? "Campo inválido")
        .join(" · ");
    }
    if (status === 401) return "Credenciales inválidas o sesión expirada.";
    if (status === 403) return "No tienes permisos para realizar esta acción.";
    if (status === 422) return "Revisa los campos del formulario (datos inválidos).";
  }
  return fallback;
}
