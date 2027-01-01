"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CART_KEY, cartCount, readCart, type CartLine } from "@/lib/shop/cart";

type Cart = {
  lines: CartLine[];
  count: number;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const CartContext = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);

  useEffect(() => {
    setLines(readCart(localStorage.getItem(CART_KEY)));
    const sync = (event: StorageEvent) => {
      if (event.key === CART_KEY) setLines(readCart(event.newValue));
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  const save = useCallback((next: CartLine[]) => {
    setLines(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  }, []);

  const cart = useMemo<Cart>(
    () => ({
      lines,
      count: cartCount(lines),
      add: (line, quantity = 1) => {
        const current = lines.find((item) => item.key === line.key);
        const merged = current
          ? lines.map((item) =>
              item.key === line.key ? { ...line, quantity: Math.min(item.quantity + quantity, line.maxQuantity) } : item,
            )
          : [...lines, { ...line, quantity: Math.min(quantity, line.maxQuantity) }];
        save(merged);
      },
      setQuantity: (key, quantity) =>
        save(
          lines
            .map((item) => (item.key === key ? { ...item, quantity: Math.min(Math.max(0, quantity), item.maxQuantity) } : item))
            .filter((item) => item.quantity > 0),
        ),
      remove: (key) => save(lines.filter((item) => item.key !== key)),
      clear: () => save([]),
    }),
    [lines, save],
  );

  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function useCart(): Cart {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart needs a CartProvider.");
  return cart;
}
