"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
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
  status: "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  total: string | number;
  subtotal?: string | number | null;
  discount_amount?: string | number;
  coupon_code?: string;
  shipping_name: string;
  shipping_phone?: string;
  shipping_address: string;
  shipping_city: string;
  shipping_postal_code?: string;
  gift_wrap?: boolean;
  gift_message?: string;
  items: {
    id: number | string;
    product_name: string;
    product_brand?: string;
    custom_note?: string;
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
  cartNotice: string | null;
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
const GUEST_CART_KEY = "abir_guest_cart_v1";
const WISHLIST_KEY = "abir_wishlist_v1";
const GUEST_CART_MERGE_PREFIX = "abir_guest_cart_merge_v1_";

interface BackendCartItem {
  id: number;
  product: number;
  name: string;
  brand: string;
  price: string | number;
  quantity: number;
  custom_note?: string;
}

interface BackendCartPayload {
  items?: BackendCartItem[];
}

interface GuestCartMergeEntry {
  productId: number;
  customNote: string;
  targetQuantity: number;
}

function guestCartEntryKey(productId: number, customNote: string): string {
  return `${productId}\u0000${customNote}`;
}

function readGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]): boolean {
  try {
    if (items.length) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    else localStorage.removeItem(GUEST_CART_KEY);
    return true;
  } catch {
    // Guest cart remains available for this page view if browser storage is unavailable.
    return false;
  }
}

function mapBackendCart(cart: BackendCartPayload): CartItem[] {
  return (cart.items ?? []).map((item) => ({
    key: `backend-${item.product}-${item.id}`,
    id: String(item.product),
    backendProductId: item.product,
    backendCartItemId: item.id,
    name: item.name,
    subtitle: item.brand || "ABIR",
    price: Number(item.price),
    quantity: item.quantity,
    customNote: item.custom_note || undefined,
  }));
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, authMode, isReady, user } = useAuth();
  const { trackEvent, resolveVerifiedProductId } = useTracking();

  const [storedItems, setStoredItems] = useState<CartItem[]>([]);
  const [itemsOwner, setItemsOwner] = useState<string | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistHydrated, setWishlistHydrated] = useState(false);
  const [previewOrders, setPreviewOrders] = useState<OrderRecord[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [giftWrap, setGiftWrap] = useState(true);
  const [giftMessage, setGiftMessage] = useState("");
  const [highContrast, setHighContrast] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [guestCartHydrated, setGuestCartHydrated] = useState(false);
  const previousAuthMode = useRef<string | null>(null);
  const persistedAuthMode = useRef<string | null>(null);
  const items = authMode === "backend"
    ? itemsOwner === `backend:${user?.id}` ? storedItems : []
    : itemsOwner === "guest" ? storedItems : [];

  useEffect(() => {
    setStoredItems(readGuestCart());
    setItemsOwner("guest");
    setGuestCartHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setWishlistIds(parsed.filter((value): value is string => typeof value === "string"));
      }
    } catch {
      // Start with an empty saved selection if storage is unavailable or corrupt.
    }
    setWishlistHydrated(true);
  }, []);

  useEffect(() => {
    if (!wishlistHydrated) return;
    try {
      if (wishlistIds.length) localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
      else localStorage.removeItem(WISHLIST_KEY);
    } catch {
      // The saved selection still works for this page view.
    }
  }, [wishlistHydrated, wishlistIds]);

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

  // The backend owns the signed-in cart. Merge compatible guest items once,
  // using absolute quantities so retrying a partial merge is safe.
  useEffect(() => {
    if (!isReady || !guestCartHydrated) return;
    if (authMode !== "backend" || !accessToken || !user) {
      if (previousAuthMode.current === "backend") {
        setStoredItems(readGuestCart());
        setItemsOwner("guest");
        setCartNotice(null);
      }
      previousAuthMode.current = authMode;
      return;
    }

    previousAuthMode.current = "backend";
    let active = true;
    setStoredItems([]);
    setItemsOwner(null);
    setCartNotice("Loading your account bag...");

    const loadAndMerge = async () => {
      try {
        const authHeaders = { Authorization: `Bearer ${accessToken}` };
        const cartResponse = await fetch("/api/cart", { headers: authHeaders, cache: "no-store" });
        if (!cartResponse.ok) throw new Error("Your account bag could not be loaded.");
        let cart = (await cartResponse.json()) as BackendCartPayload;

        const guestItems = readGuestCart();
        const planKey = `${GUEST_CART_MERGE_PREFIX}${user.id}`;
        let plan: GuestCartMergeEntry[] = [];
        try {
          const savedPlan = localStorage.getItem(planKey);
          if (savedPlan) {
            plan = (JSON.parse(savedPlan) as GuestCartMergeEntry[]).map((entry) => ({
              ...entry,
              customNote: entry.customNote ?? "",
            }));
          }
        } catch {
          plan = [];
        }

        if (guestItems.length > 0) {
          const plannedKeys = new Set(plan.map((entry) => guestCartEntryKey(entry.productId, entry.customNote)));
          const quantities = new Map<string, { productId: number; customNote: string; quantity: number }>();
          for (const item of guestItems) {
            const resolved = resolveVerifiedProductId(item.id) ?? item.backendProductId;
            if (!resolved) continue;
            const customNote = item.customNote?.trim() ?? "";
            const key = guestCartEntryKey(resolved, customNote);
            if (plannedKeys.has(key)) continue;
            const entry = quantities.get(key) ?? { productId: resolved, customNote, quantity: 0 };
            entry.quantity += item.quantity;
            quantities.set(key, entry);
          }
          const additions = Array.from(quantities.values()).map(({ productId, customNote, quantity }) => {
            const existing = cart.items?.find(
              (item) => item.product === productId && (item.custom_note ?? "") === customNote
            );
            return { productId, customNote, targetQuantity: (existing?.quantity ?? 0) + quantity };
          });
          plan = [...plan, ...additions];
          if (plan.length) localStorage.setItem(planKey, JSON.stringify(plan));
        }

        const completedKeys = new Set<string>();
        for (const entry of plan) {
          if (!active) return;
          const existing = cart.items?.find(
            (item) => item.product === entry.productId && (item.custom_note ?? "") === entry.customNote
          );
          const response = existing
            ? await fetch(`/api/cart/items/${existing.id}`, {
                method: "PATCH",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ quantity: entry.targetQuantity }),
              })
            : await fetch("/api/cart", {
                method: "POST",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({
                  product_id: entry.productId,
                  quantity: entry.targetQuantity,
                  custom_note: entry.customNote,
                }),
              });
          if (!response.ok) break;
          cart = (await response.json()) as BackendCartPayload;
          completedKeys.add(guestCartEntryKey(entry.productId, entry.customNote));
          const guestCartSaved = writeGuestCart(guestItems.filter((item) => {
            const resolved = resolveVerifiedProductId(item.id) ?? item.backendProductId;
            const key = resolved ? guestCartEntryKey(resolved, item.customNote?.trim() ?? "") : "";
            return !completedKeys.has(key);
          }));
          if (!guestCartSaved) break;
          plan = plan.filter(
            (pending) => guestCartEntryKey(pending.productId, pending.customNote) !== guestCartEntryKey(entry.productId, entry.customNote)
          );
          if (plan.length) localStorage.setItem(planKey, JSON.stringify(plan));
          else localStorage.removeItem(planKey);
        }

        if (!active) return;
        setStoredItems(mapBackendCart(cart));
        setItemsOwner(`backend:${user.id}`);
        const remaining = readGuestCart();
        if (plan.length) {
          setCartNotice("Some guest bag items could not be transferred. They remain saved locally for you to review.");
        } else if (remaining.length) {
          setCartNotice("Some guest bag items have no matching store product. They remain saved locally; sign out to review them.");
        } else {
          setCartNotice(null);
        }
      } catch {
        if (active) setCartNotice("Your account bag could not be loaded. Your guest bag has been kept locally.");
      }
    };

    void loadAndMerge();
    return () => {
      active = false;
    };
  }, [accessToken, authMode, guestCartHydrated, isReady, resolveVerifiedProductId, user?.id]);

  useEffect(() => {
    if (!isReady || !guestCartHydrated) return;
    if (authMode === "backend") {
      persistedAuthMode.current = "backend";
      return;
    }
    if (persistedAuthMode.current === "backend") {
      persistedAuthMode.current = authMode;
      return;
    }
    writeGuestCart(items);
    persistedAuthMode.current = authMode;
  }, [authMode, guestCartHydrated, isReady, items]);

  const applyLocalAdd = (incoming: Omit<CartItem, "quantity">) => {
    setItemsOwner("guest");
    setStoredItems((previous) => {
      const existing = previous.find((item) => item.key === incoming.key);
      const next = existing
        ? previous.map((item) => item.key === incoming.key
            ? { ...item, quantity: item.quantity + 1 }
            : item)
        : [...previous, { ...incoming, quantity: 1 }];
      return next;
    });
    setCartNotice(null);
    setIsBagOpen(true);
  };

  const addItem = (incoming: Omit<CartItem, "quantity">) => {
    const verifiedPid = resolveVerifiedProductId(incoming.id);
    const backendPid = verifiedPid ?? incoming.backendProductId;

    if (authMode === "backend") {
      if (!accessToken || !backendPid) {
        setCartNotice("This product is not available in the account catalog yet. Your account bag was not changed.");
        setIsBagOpen(true);
        return;
      }
      void fetch("/api/cart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ product_id: backendPid, quantity: 1, custom_note: incoming.customNote ?? "" }),
      }).then(async (response) => {
        const cart = (await response.json().catch(() => ({}))) as BackendCartPayload & { detail?: string };
        if (!response.ok) {
          setCartNotice(cart.detail || "The store could not update your account bag.");
          setIsBagOpen(true);
          return;
        }
        setStoredItems(mapBackendCart(cart));
        setItemsOwner(`backend:${user?.id}`);
        setCartNotice(null);
        setIsBagOpen(true);
        trackEvent({ event_type: "ADD_TO_CART", page_type: "CART", page_path: "/cart", product: backendPid });
      }).catch(() => {
        setCartNotice("The store could not be reached. Your account bag was not changed.");
        setIsBagOpen(true);
      });
      return;
    }

    applyLocalAdd(incoming);
    trackEvent({
      event_type: "ADD_TO_CART",
      page_type: "CART",
      page_path: "/cart",
      product: verifiedPid ?? incoming.backendProductId,
    });
  };

  const applyLocalQty = (key: string, delta: number) => {
    setItemsOwner("guest");
    setStoredItems((previous) => {
      const next = previous
        .map((item) => item.key === key ? { ...item, quantity: item.quantity + delta } : item)
        .filter((item) => item.quantity > 0);
      return next;
    });
  };

  const updateQty = (key: string, delta: number) => {
    const current = items.find((item) => item.key === key);
    if (!current) return;
    const productId = resolveVerifiedProductId(current.id) ?? current.backendProductId;
    const nextQuantity = current.quantity + delta;

    if (authMode === "backend") {
      if (!accessToken || !current.backendCartItemId) {
        setCartNotice("Your account bag is still loading. Try that change again in a moment.");
        return;
      }
      const url = `/api/cart/items/${current.backendCartItemId}`;
      const request = nextQuantity <= 0
        ? fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } })
        : fetch(url, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({ quantity: nextQuantity }),
          });
      void request.then(async (response) => {
        const cart = (await response.json().catch(() => ({}))) as BackendCartPayload & { detail?: string };
        if (!response.ok) {
          setCartNotice(cart.detail || "The store could not update your account bag.");
          return;
        }
        setStoredItems(mapBackendCart(cart));
        setItemsOwner(`backend:${user?.id}`);
        setCartNotice(null);
        if (delta < 0) trackEvent({ event_type: "REMOVE_FROM_CART", page_type: "CART", page_path: "/cart", product: productId });
      }).catch(() => setCartNotice("The store could not be reached. Your account bag was not changed."));
      return;
    }

    applyLocalQty(key, delta);
    if (delta < 0) trackEvent({ event_type: "REMOVE_FROM_CART", page_type: "CART", page_path: "/cart", product: productId });
  };

  const removeItem = (key: string) => {
    const current = items.find((item) => item.key === key);
    if (!current) return;
    const productId = resolveVerifiedProductId(current.id) ?? current.backendProductId;

    if (authMode === "backend") {
      if (!accessToken || !current.backendCartItemId) {
        setCartNotice("Your account bag is still loading. Try that change again in a moment.");
        return;
      }
      void fetch(`/api/cart/items/${current.backendCartItemId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      }).then(async (response) => {
        const cart = (await response.json().catch(() => ({}))) as BackendCartPayload & { detail?: string };
        if (!response.ok) {
          setCartNotice(cart.detail || "The store could not update your account bag.");
          return;
        }
        setStoredItems(mapBackendCart(cart));
        setItemsOwner(`backend:${user?.id}`);
        setCartNotice(null);
        trackEvent({ event_type: "REMOVE_FROM_CART", page_type: "CART", page_path: "/cart", product: productId });
      }).catch(() => setCartNotice("The store could not be reached. Your account bag was not changed."));
      return;
    }

    setItemsOwner("guest");
    setStoredItems((previous) => {
      const next = previous.filter((item) => item.key !== key);
      return next;
    });
    trackEvent({ event_type: "REMOVE_FROM_CART", page_type: "CART", page_path: "/cart", product: productId });
  };

  const clearCart = () => {
    setStoredItems([]);
    setItemsOwner(authMode === "backend" && user ? `backend:${user.id}` : "guest");
    setCartNotice(null);
    if (authMode !== "backend") writeGuestCart([]);
  };

  const savePreviewOrder = (order: OrderRecord) => {
    const next = [order, ...previewOrders];
    setPreviewOrders(next);
    try {
      localStorage.setItem(PREVIEW_ORDERS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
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
        cartNotice,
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
