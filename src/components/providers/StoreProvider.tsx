"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";
import { CheckCircle2, Info, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ScrollProgressBar,
  ScrollToTopButton,
  StudioStarfield,
} from "@/components/ui/StudioEffects";
import { ProductQuickViewModal } from "@/components/marketplace/ProductQuickViewModal";
import {
  CURRENCY_COOKIE,
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  formatMoney as formatMoneyHelper,
  normalizeCurrency,
  normalizeLocale,
  type Currency,
  type Locale,
} from "@/lib/i18n";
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
  locale: Locale;
  setLocale: (locale: Locale) => void;
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  formatMoney: (
    cents: number,
    options?: { isFree?: boolean; exact?: boolean }
  ) => string;
  t: (vi: string, en: string) => string;
  quickViewProduct: ProductDTO | null;
  openProductModal: (product: ProductDTO) => void;
  closeProductModal: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_STORAGE_KEY = "aobkm_store_cart_v1";
const WISHLIST_STORAGE_KEY = "aobkm_store_wishlist_v1";

function writeCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

function StoreProviderInner({
  children,
  siteConfig,
  initialLocale,
  initialCurrency,
}: {
  children: React.ReactNode;
  siteConfig: PublicSiteConfig;
  initialLocale: Locale;
  initialCurrency: Currency;
}) {
  const router = useRouter();
  const { status } = useSession();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [currency, setCurrencyState] = useState<Currency>(initialCurrency);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductDTO | null>(
    null
  );

  const openProductModal = useCallback((product: ProductDTO) => {
    setQuickViewProduct(product);
  }, []);

  const closeProductModal = useCallback(() => {
    setQuickViewProduct(null);
  }, []);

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

  const setLocale = useCallback(
    (next: Locale) => {
      const normalized = normalizeLocale(next);
      setLocaleState(normalized);
      writeCookie(LOCALE_COOKIE, normalized);
      try {
        localStorage.setItem(LOCALE_COOKIE, normalized);
      } catch {
        // Ignore storage errors
      }
      if (typeof document !== "undefined") {
        document.documentElement.lang = normalized;
      }
      notify(
        normalized === "vi"
          ? "Đã chuyển ngôn ngữ sang Tiếng Việt"
          : "Language switched to English",
        "info"
      );
      router.refresh();
    },
    [notify, router]
  );

  const setCurrency = useCallback(
    (next: Currency) => {
      const normalized = normalizeCurrency(next);
      setCurrencyState(normalized);
      writeCookie(CURRENCY_COOKIE, normalized);
      try {
        localStorage.setItem(CURRENCY_COOKIE, normalized);
      } catch {
        // Ignore storage errors
      }
      notify(
        normalized === "VND"
          ? locale === "vi"
            ? "Đơn vị tiền tệ: VNĐ (₫)"
            : "Currency switched to VND (₫)"
          : locale === "vi"
            ? "Đơn vị tiền tệ: Đô la Mỹ ($ USD)"
            : "Currency switched to USD ($)",
        "info"
      );
      router.refresh();
    },
    [locale, notify, router]
  );

  const formatMoney = useCallback(
    (cents: number, options?: { isFree?: boolean; exact?: boolean }) =>
      formatMoneyHelper(cents, currency, locale, options),
    [currency, locale]
  );

  const t = useCallback(
    (vi: string, en: string) => (locale === "vi" ? vi : en),
    [locale]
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
      notify(
        locale === "vi"
          ? `Đã thêm "${product.name}" vào giỏ hàng`
          : `Added "${product.name}" to cart`
      );
      if (openDrawer) setCartOpen(true);
    },
    [locale, notify]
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
          ? locale === "vi"
            ? `Đã bỏ "${product.name}" khỏi yêu thích`
            : `Removed "${product.name}" from wishlist`
          : locale === "vi"
            ? `Đã lưu "${product.name}" vào yêu thích`
            : `Saved "${product.name}" to wishlist`,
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
    [wishlistIds, status, siteConfig.databaseConnected, locale, notify]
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
      locale,
      setLocale,
      currency,
      setCurrency,
      formatMoney,
      t,
      quickViewProduct,
      openProductModal,
      closeProductModal,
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
      locale,
      setLocale,
      currency,
      setCurrency,
      formatMoney,
      t,
      quickViewProduct,
      openProductModal,
      closeProductModal,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <StoreContext.Provider value={value}>
        <StudioStarfield />
        <ScrollProgressBar />
        <div className="relative z-10">{children}</div>
        <ProductQuickViewModal />
        <ScrollToTopButton />
        <div className="pointer-events-none fixed bottom-20 right-5 z-50 flex flex-col gap-2">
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
    </MotionConfig>
  );
}

export function StoreProvider({
  children,
  siteConfig,
  initialLocale = DEFAULT_LOCALE,
  initialCurrency = DEFAULT_CURRENCY,
}: {
  children: React.ReactNode;
  siteConfig: PublicSiteConfig;
  initialLocale?: Locale;
  initialCurrency?: Currency;
}) {
  return (
    <SessionProvider>
      <StoreProviderInner
        siteConfig={siteConfig}
        initialLocale={initialLocale}
        initialCurrency={initialCurrency}
      >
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
