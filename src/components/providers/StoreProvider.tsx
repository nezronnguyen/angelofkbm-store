"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SessionProvider, useSession } from "next-auth/react";
import { CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { CartItem, ProductDTO, PublicSiteConfig } from "@/types/marketplace";

interface ToastMessage {
  id: string;
  text: string;
  variant?: "success" | "info";
}

interface StoreContextValue {
  cart: CartItem[];
  cartCount: number;
  cartSubtotalCents: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: ProductDTO, openDrawer?: boolean) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (product: ProductDTO) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  siteConfig: PublicSiteConfig;
  notify: (text: string, variant?: "success" | "info") => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = "aobkm_store_cart_v1";
const WISHLIST_STORAGE_KEY = "aobkm_store_wishlist_v1";

function StoreProviderInner({
  children,
  siteConfig,
}: {
  children: React.ReactNode;
  siteConfig: PublicSiteConfig;
}) {
  const { status } = useSession();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const notify = useCallback(
    (text: string, variant: "success" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  // Hydrate cart & local wishlist
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedWish) {
        const parsed = JSON.parse(savedWish);
        if (Array.isArray(parsed)) setWishlistIds(parsed);
      }
    } catch {
      // Ignore corrupt storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore
    }
  }, [wishlistIds, hydrated]);

  // Sync wishlist with PostgreSQL when user is signed in
  useEffect(() => {
    if (status !== "authenticated" || !siteConfig.databaseConnected) return;
    let active = true;
    fetch("/api/wishlist")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.items) return;
        const dbIds = data.items.map(
          (i: { productId: string }) => i.productId
        );
        setWishlistIds(dbIds);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [status, siteConfig.databaseConnected]);

  const addToCart = useCallback(
    (product: ProductDTO, openDrawer = true) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, quantity: Math.min(20, i.quantity + 1) }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            categoryName: product.categoryName,
            marketplace: product.marketplace,
            thumbnailUrl: product.thumbnailUrl,
            priceCents: product.isFree ? 0 : product.priceCents,
            compareAtCents: product.compareAtCents,
            isFree: product.isFree,
            quantity: 1,
          },
        ];
      });
      notify(`Đã thêm "${product.name}" vào giỏ hàng`);
      if (openDrawer) setCartOpen(true);
    },
    [notify]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(20, quantity) }
          : i
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (product: ProductDTO) => {
      const exists = wishlistIds.includes(product.id);
      setWishlistIds((prev) =>
        exists ? prev.filter((id) => id !== product.id) : [...prev, product.id]
      );
      notify(
        exists
          ? `Đã bỏ "${product.name}" khỏi yêu thích`
          : `Đã lưu "${product.name}" vào yêu thích`,
        "info"
      );

      if (status === "authenticated" && siteConfig.databaseConnected) {
        try {
          if (exists) {
            await fetch(
              `/api/wishlist?productId=${encodeURIComponent(product.id)}`,
              { method: "DELETE" }
            );
          } else {
            await fetch("/api/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: product.id }),
            });
          }
        } catch {
          // Keep optimistic local state
        }
      }
    },
    [wishlistIds, status, siteConfig.databaseConnected, notify]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotalCents = useMemo(
    () => cart.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    [cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      cart,
      cartCount,
      cartSubtotalCents,
      cartOpen,
      setCartOpen,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      wishlistIds,
      toggleWishlist,
      isWishlisted,
      siteConfig,
      notify,
    }),
    [
      cart,
      cartCount,
      cartSubtotalCents,
      cartOpen,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      wishlistIds,
      toggleWishlist,
      isWishlisted,
      siteConfig,
      notify,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      {/* Subtle bottom-right toast stack */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#E11D48]/35 bg-[#141118]/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur-md"
            >
              {toast.variant === "info" ? (
                <Info className="h-4 w-4 shrink-0 text-[#DC2626]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E11D48]" />
              )}
              <span className="max-w-xs truncate">{toast.text}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() =>
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                }
                className="ml-1 text-[#9295A5] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </StoreContext.Provider>
  );
}

export function StoreProvider({
  children,
  siteConfig,
}: {
  children: React.ReactNode;
  siteConfig: PublicSiteConfig;
}) {
  return (
    <SessionProvider>
      <StoreProviderInner siteConfig={siteConfig}>
        {children}
      </StoreProviderInner>
    </SessionProvider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
