import { apiClient } from "./client";
import type { Order, OrderStatus, Product, ProductPayload, User } from "../types";

export async function adminFetchProducts(): Promise<Product[]> {
  const { data } = await apiClient.get<Product[]>("/admin/products");
  return data;
}

export async function adminCreateProduct(payload: ProductPayload): Promise<Product> {
  const { data } = await apiClient.post<Product>("/admin/products", payload);
  return data;
}

export async function adminUpdateProduct(
  id: number,
  payload: Partial<ProductPayload> & { is_active?: boolean }
): Promise<Product> {
  const { data } = await apiClient.put<Product>(`/admin/products/${id}`, payload);
  return data;
}

export async function adminDeactivateProduct(id: number): Promise<Product> {
  const { data } = await apiClient.delete<Product>(`/admin/products/${id}`);
  return data;
}

export async function adminFetchOrders(): Promise<Order[]> {
  const { data } = await apiClient.get<Order[]>("/admin/orders");
  return data;
}

export async function adminUpdateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  const { data } = await apiClient.patch<Order>(`/admin/orders/${id}/status`, { status });
  return data;
}

export async function adminDeleteAllOrders(): Promise<{ deleted_orders: number }> {
  const { data } = await apiClient.delete<{ deleted_orders: number }>("/admin/orders");
  return data;
}

export async function adminDeleteOrder(id: number): Promise<{ deleted_order_id: number }> {
  const { data } = await apiClient.delete<{ deleted_order_id: number }>(`/admin/orders/${id}`);
  return data;
}

export async function adminFetchUsers(): Promise<User[]> {
  const { data } = await apiClient.get<User[]>("/admin/users");
  return data;
}
