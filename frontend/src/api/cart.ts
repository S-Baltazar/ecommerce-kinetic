import { apiClient } from "./client";
import type { Cart } from "../types";

export async function fetchCart(): Promise<Cart> {
  const { data } = await apiClient.get<Cart>("/cart");
  return data;
}

export async function addCartItem(product_id: number, quantity = 1): Promise<Cart> {
  const { data } = await apiClient.post<Cart>("/cart/items", { product_id, quantity });
  return data;
}

export async function updateCartItemQuantity(product_id: number, quantity: number): Promise<Cart> {
  const { data } = await apiClient.patch<Cart>(`/cart/items/${product_id}`, { quantity });
  return data;
}

export async function removeCartItem(product_id: number): Promise<Cart> {
  const { data } = await apiClient.delete<Cart>(`/cart/items/${product_id}`);
  return data;
}

export async function clearCartApi(): Promise<Cart> {
  const { data } = await apiClient.delete<Cart>("/cart");
  return data;
}
