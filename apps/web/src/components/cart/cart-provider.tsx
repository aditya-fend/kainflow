"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cartTotal, type CartItem } from "@/lib/cart";
import {
  getCartServerSnapshot,
  getCartSnapshot,
  getClientHydrated,
  getServerHydrated,
  subscribeCart,
  subscribeHydration,
  writeCartItems,
} from "@/lib/cart-storage";

interface CartContextValue {
  items: CartItem[];
  hydrated: boolean;
  itemCount: number;
  total: number;
  addItem: (item: CartItem) => { capped: boolean; quantity: number };
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getCartServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getClientHydrated,
    getServerHydrated,
  );

  const addItem = useCallback(
    (item: CartItem): { capped: boolean; quantity: number } => {
      const current = getCartSnapshot();
      const existing = current.find((entry) => entry.key === item.key);
      const desired = (existing?.quantity ?? 0) + item.quantity;
      const quantity = Math.min(desired, item.maxQuantity);
      const capped = desired > item.maxQuantity;

      if (existing) {
        writeCartItems(
          current.map((entry) =>
            entry.key === item.key
              ? { ...entry, quantity, maxQuantity: item.maxQuantity }
              : entry,
          ),
        );
      } else {
        writeCartItems([...current, { ...item, quantity }]);
      }

      return { capped, quantity };
    },
    [],
  );

  const updateQuantity = useCallback((key: string, quantity: number) => {
    writeCartItems(
      getCartSnapshot().map((entry) =>
        entry.key === key ? { ...entry, quantity } : entry,
      ),
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    writeCartItems(
      getCartSnapshot().filter((entry) => entry.key !== key),
    );
  }, []);

  const clearCart = useCallback(() => {
    writeCartItems([]);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      itemCount: items.length,
      total: cartTotal(items),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, hydrated, addItem, updateQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart harus dipakai di dalam CartProvider");
  }
  return context;
}
