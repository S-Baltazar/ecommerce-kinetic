import { apiClient } from "./client";
import type { Order } from "../types";

export interface CreateOrderPayload {
  whatsapp_number: string;
}

export async function createOrder(payload?: CreateOrderPayload): Promise<Order> {
  const { data } = await apiClient.post<Order>("/orders", payload ?? undefined);
  return data;
}

export async function fetchMyOrders(): Promise<Order[]> {
  const { data } = await apiClient.get<Order[]>("/orders/me");
  return data;
}
