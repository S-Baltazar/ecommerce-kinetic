export type UserRole = "customer" | "admin";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  auth_provider?: string;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: string;
  stock: number;
  category: string;
  image_url: string;
  is_active: boolean;
  created_at: string;
}

export interface ProductFilters {
  q?: string;
  category?: string;
  min_price?: string;
  max_price?: string;
  skip?: number;
  limit?: number;
}

export interface CartItem {
  id: number;
  product_id: number;
  quantity: number;
  subtotal: string;
  product: Product;
}

export interface Cart {
  items: CartItem[];
  total: string;
}

export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface OrderItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: string;
  product?: {
    id: number;
    name: string;
    category: string;
    image_url: string;
  } | null;
}

export interface OrderUserSummary {
  id: number;
  email: string;
  full_name: string;
}

export interface Order {
  id: number;
  user_id: number;
  total_amount: string;
  whatsapp_number?: string;
  payment_method?: string;
  payment_receipt_filename?: string | null;
  payment_receipt_data?: string | null;
  status: OrderStatus;
  created_at: string;
  user?: OrderUserSummary | null;
  items: OrderItem[];
}

export interface ProductPayload {
  name: string;
  description: string;
  price: string;
  stock: number;
  category: string;
  image_url: string;
}
