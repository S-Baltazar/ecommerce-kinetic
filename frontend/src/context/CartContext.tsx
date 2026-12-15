import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  addCartItem,
  clearCartApi,
  fetchCart,
  removeCartItem,
  updateCartItemQuantity,
} from "../api/cart";
import { useAuth } from "./AuthContext";
import type { CartItem } from "../types";

interface CartContextValue {
  items: CartItem[];
  total: string;
  itemCount: number;
  loading: boolean;
  refreshCart: () => Promise<void>;
  addItem: (productId: number, quantity?: number) => Promise<void>;
  updateQuantity: (productId: number, quantity: number) => Promise<void>;
  removeItem: (productId: number) => Promise<void>;
  clearCart: () => Promise<void>;
}

export const PENDING_CART_ITEM_KEY = "kinetic_pending_cart_item";

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [total, setTotal] = useState<string>("0.00");
  const [loading, setLoading] = useState<boolean>(false);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setItems([]);
      setTotal("0.00");
      return;
    }
    setLoading(true);
    try {
      const rawPending = sessionStorage.getItem(PENDING_CART_ITEM_KEY);
      if (rawPending) {
        sessionStorage.removeItem(PENDING_CART_ITEM_KEY);
        try {
          const pending = JSON.parse(rawPending) as { productId?: number; quantity?: number };
          if (pending.productId && pending.quantity && pending.quantity > 0) {
            await addCartItem(pending.productId, pending.quantity);
          }
        } catch {
          // ignore malformed pending item
        }
      }
      const data = await fetchCart();
      setItems(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addItem = useCallback(async (productId: number, quantity = 1) => {
    const data = await addCartItem(productId, quantity);
    setItems(data.items);
    setTotal(data.total);
  }, []);

  const updateQuantity = useCallback(async (productId: number, quantity: number) => {
    const data = await updateCartItemQuantity(productId, quantity);
    setItems(data.items);
    setTotal(data.total);
  }, []);

  const removeItem = useCallback(async (productId: number) => {
    const data = await removeCartItem(productId);
    setItems(data.items);
    setTotal(data.total);
  }, []);

  const clearCart = useCallback(async () => {
    const data = await clearCartApi();
    setItems(data.items);
    setTotal(data.total);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      total,
      itemCount,
      loading,
      refreshCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, total, itemCount, loading, refreshCart, addItem, updateQuantity, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
