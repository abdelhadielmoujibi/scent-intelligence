"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface CartItem {
  key: string;
  id: string;
  name: string;
  subtitle: string;
  price: number;
  quantity: number;
  customNote?: string;
}

interface CartContextValue {
  items: CartItem[];
  wishlistIds: string[];
  isBagOpen: boolean;
  isWishlistOpen: boolean;
  isSearchOpen: boolean;
  giftWrap: boolean;
  giftMessage: string;
  highContrast: boolean;
  openBag: () => void;
  closeBag: () => void;
  openWishlist: () => void;
  closeWishlist: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  addItem: (item: Omit<CartItem, "quantity">) => void;
  updateQty: (key: string, delta: number) => void;
  removeItem: (key: string) => void;
  toggleWishlist: (id: string) => void;
  setGiftWrap: (val: boolean) => void;
  setGiftMessage: (val: string) => void;
  setHighContrast: (val: boolean) => void;
  totalCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([
    {
      key: "abir-no-1-edp-3.4 FL. OZ.",
      id: "abir-no-1-edp",
      name: "ABIR N°1",
      subtitle: "3.4 FL. OZ. · EAU DE PARFUM SPRAY",
      price: 190,
      quantity: 1,
    },
  ]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([
    "abir-st-moritz",
    "noir-exclusif-coffret",
  ]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [giftWrap, setGiftWrap] = useState(true);
  const [giftMessage, setGiftMessage] = useState("");
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("high-contrast", highContrast);
  }, [highContrast]);

  const addItem = (incoming: Omit<CartItem, "quantity">) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.key === incoming.key);
      if (existing) {
        return prev.map((i) =>
          i.key === incoming.key ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...incoming, quantity: 1 }];
    });
    setIsBagOpen(true);
  };

  const updateQty = (key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const toggleWishlist = (id: string) => {
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        wishlistIds,
        isBagOpen,
        isWishlistOpen,
        isSearchOpen,
        giftWrap,
        giftMessage,
        highContrast,
        openBag: () => setIsBagOpen(true),
        closeBag: () => setIsBagOpen(false),
        openWishlist: () => setIsWishlistOpen(true),
        closeWishlist: () => setIsWishlistOpen(false),
        openSearch: () => setIsSearchOpen(true),
        closeSearch: () => setIsSearchOpen(false),
        addItem,
        updateQty,
        removeItem,
        toggleWishlist,
        setGiftWrap,
        setGiftMessage,
        setHighContrast,
        totalCount,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
