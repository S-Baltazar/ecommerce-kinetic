import axios from "axios";

export const TOKEN_STORAGE_KEY = "kinetic_access_token";

export const apiClient = axios.create({
  baseURL: "http://localhost:8000",
  withCredentials: true,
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
