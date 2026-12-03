"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useTracking } from "@/context/TrackingContext";

export interface CartItem {
  key: string;
  id: string;
  backendProductId?: number;
  backendCartItemId?: number;
  name: string;
  subtitle: string;
  price: number;
  quantity: number;
  customNote?: string;
}

export interface OrderRecord {
  id: number | string;
  status: "PENDING" | "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  total: string | number;
  shipping_name: string;
  shipping_phone?: string;
  shipping_address: string;
  shipping_city: string;
  shipping_postal_code?: string;
  items: {
    id: number | string;
    product_name: string;
    product_brand?: string;
    unit_price: string | number;
    quantity: number;
    subtotal: string | number;
  }[];
  created_at: string;
  mode?: "backend" | "preview";
}

interface CartContextValue {
  items: CartItem[];
  wishlistIds: string[];
  previewOrders: OrderRecord[];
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
  clearCart: () => void;
  savePreviewOrder: (order: OrderRecord) => void;
  toggleWishlist: (id: string) => void;
  setGiftWrap: (val: boolean) => void;
  setGiftMessage: (val: string) => void;
  setHighContrast: (val: boolean) => void;
  totalCount: number;
  subtotal: number;
}

const PREVIEW_ORDERS_KEY = "abir_preview_orders_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, authMode } = useAuth();
  const { trackEvent, resolveVerifiedProductId } = useTracking();

  const [items, setItems] = useState<CartItem[]>([
    {
      key: "abir-no-1-edp-3.4 FL. OZ.",
      id: "abir-no-1-edp",
      backendProductId: 6,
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
  const [previewOrders, setPreviewOrders] = useState<OrderRecord[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [giftWrap, setGiftWrap] = useState(true);
  const [giftMessage, setGiftMessage] = useState("");
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("high-contrast", highContrast);
  }, [highContrast]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREVIEW_ORDERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OrderRecord[];
        const id = window.requestAnimationFrame(() => setPreviewOrders(parsed));
        return () => window.cancelAnimationFrame(id);
      }
    } catch {
      // Ignore corrupt storage
    }
  }, []);

  // Load server cart when signed in against live Django backend
  useEffect(() => {
    if (authMode !== "backend" || !accessToken) return;
    let active = true;
    fetch("/api/cart", {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.items) || data.items.length === 0) return;
        const mapped: CartItem[] = data.items.map(
          (it: {
            id: number;
            product: number;
            name: string;
            brand: string;
            price: string | number;
            quantity: number;
          }) => ({
            key: `backend-${it.product}`,
            id: String(it.product),
            backendProductId: it.product,
            backendCartItemId: it.id,
            name: it.name,
            subtitle: it.brand || "ABIR",
            price: Number(it.price),
            quantity: it.quantity,
          })
        );
        setItems(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken, authMode]);

  const applyLocalAdd = (incoming: Omit<CartItem, "quantity">, backendCartItemId?: number) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.key === incoming.key);
      if (existing) {
        return prev.map((i) =>
          i.key === incoming.key
            ? { ...i, quantity: i.quantity + 1, backendCartItemId: backendCartItemId ?? i.backendCartItemId }
            : i
        );
      }
      return [...prev, { ...incoming, backendCartItemId: backendCartItemId ?? incoming.backendCartItemId, quantity: 1 }];
    });
    setIsBagOpen(true);
  };

  const addItem = (incoming: Omit<CartItem, "quantity">) => {
    const verifiedPid = resolveVerifiedProductId(incoming.id);
    const backendPid = verifiedPid ?? incoming.backendProductId;

    if (authMode === "backend" && accessToken && backendPid) {
      fetch("/api/cart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          product_id: backendPid,
          quantity: 1,
        }),
      })
        .then(async (res) => {
          if (res.ok) {
            const cartData = await res.json().catch(() => null);
            const matched = Array.isArray(cartData?.items)
              ? cartData.items.find((it: { id: number; product: number }) => it.product === backendPid)
              : null;
            applyLocalAdd(incoming, matched?.id);
            trackEvent({
              event_type: "ADD_TO_CART",
              page_type: "CART",
              page_path: "/cart",
              product: verifiedPid,
            });
            return;
          }
          // Only fall back to preview add if backend is unreachable (5xx), never if validation failed (4xx)
          if (res.status >= 500) {
            applyLocalAdd(incoming);
            trackEvent({
              event_type: "ADD_TO_CART",
              page_type: "CART",
              page_path: "/cart",
              product: verifiedPid,
            });
          }
        })
        .catch(() => {
          applyLocalAdd(incoming);
          trackEvent({
            event_type: "ADD_TO_CART",
            page_type: "CART",
            page_path: "/cart",
            product: verifiedPid,
          });
        });
      return;
    }

    applyLocalAdd(incoming);
    trackEvent({
      event_type: "ADD_TO_CART",
      page_type: "CART",
      page_path: "/cart",
      product: verifiedPid,
    });
  };

  const applyLocalQty = (key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const updateQty = (key: string, delta: number) => {
    const current = items.find((i) => i.key === key);
    if (!current) return;
    const verifiedPid = resolveVerifiedProductId(current.id);
    const nextQty = current.quantity + delta;

    if (authMode === "backend" && accessToken && current.backendCartItemId) {
      const req =
        nextQty <= 0
          ? fetch(`/api/cart/items/${current.backendCartItemId}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${accessToken}` },
            })
          : fetch(`/api/cart/items/${current.backendCartItemId}`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({ quantity: nextQty }),
            });

      req
        .then((res) => {
          if (res.ok || res.status >= 500) {
            applyLocalQty(key, delta);
            if (delta < 0) {
              trackEvent({
                event_type: "REMOVE_FROM_CART",
                page_type: "CART",
                page_path: "/cart",
                product: verifiedPid,
              });
            }
          }
        })
        .catch(() => {
          applyLocalQty(key, delta);
          if (delta < 0) {
            trackEvent({
              event_type: "REMOVE_FROM_CART",
              page_type: "CART",
              page_path: "/cart",
              product: verifiedPid,
            });
          }
        });
      return;
    }

    applyLocalQty(key, delta);
    if (delta < 0) {
      trackEvent({
        event_type: "REMOVE_FROM_CART",
        page_type: "CART",
        page_path: "/cart",
        product: verifiedPid,
      });
    }
  };

  const removeItem = (key: string) => {
    const current = items.find((i) => i.key === key);
    if (!current) return;
    const verifiedPid = resolveVerifiedProductId(current.id);

    if (authMode === "backend" && accessToken && current.backendCartItemId) {
      fetch(`/api/cart/items/${current.backendCartItemId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then((res) => {
          if (res.ok || res.status >= 500) {
            setItems((prev) => prev.filter((i) => i.key !== key));
            trackEvent({
              event_type: "REMOVE_FROM_CART",
              page_type: "CART",
              page_path: "/cart",
              product: verifiedPid,
            });
          }
        })
        .catch(() => {
          setItems((prev) => prev.filter((i) => i.key !== key));
          trackEvent({
            event_type: "REMOVE_FROM_CART",
            page_type: "CART",
            page_path: "/cart",
            product: verifiedPid,
          });
        });
      return;
    }

    setItems((prev) => prev.filter((i) => i.key !== key));
    trackEvent({
      event_type: "REMOVE_FROM_CART",
      page_type: "CART",
      page_path: "/cart",
      product: verifiedPid,
    });
  };

  const clearCart = () => {
    setItems([]);
  };

  const savePreviewOrder = (order: OrderRecord) => {
    setPreviewOrders((prev) => {
      const next = [order, ...prev];
      try {
        localStorage.setItem(PREVIEW_ORDERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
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
        previewOrders,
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
        clearCart,
        savePreviewOrder,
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
