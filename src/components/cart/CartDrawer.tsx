"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotalCents,
    cartOpen,
    setCartOpen,
    updateQuantity,
    removeFromCart,
    formatMoney,
    t,
  } = useStore();

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            aria-label={t("Giỏ hàng", "Shopping cart")}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0E0C12] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#FF1E42]" />
                <h2 className="font-display text-base font-bold text-white">
                  {t("Giỏ Hàng Của Bạn", "Your Cart")}
                </h2>
                <span className="rounded-full bg-[#E11D48]/20 px-2 py-0.5 text-xs font-semibold text-[#FDA4AF]">
                  {cartCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label={t("Đóng giỏ hàng", "Close cart")}
                className="rounded-lg p-1.5 text-[#9A96A6] transition hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#141118] ring-1 ring-white/10">
                    <ShoppingBag className="h-6 w-6 text-[#9A96A6]" />
                  </div>
                  <p className="font-display text-base font-semibold text-white">
                    {t("Giỏ hàng đang trống", "Your cart is empty")}
                  </p>
                  <p className="mt-1 max-w-xs text-sm text-[#9A96A6]">
                    {t(
                      "Khám phá kho FiveM Launcher, Scripts, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê.",
                      "Explore FiveM Launchers, Scripts, Minecraft Modpacks, Discord Bots & Boosting Services."
                    )}
                  </p>
                  <Link
                    href="/store"
                    onClick={() => setCartOpen(false)}
                    className="btn-crimson-glow mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                  >
                    {t("Xem Gian Hàng", "Browse Store")}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3.5">
                  {cart.map((item) => (
                    <li
                      key={item.productId}
                      className="flex gap-3.5 rounded-xl border border-white/[0.07] bg-[#141118] p-3"
                    >
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={() => setCartOpen(false)}
                        className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#060609]"
                      >
                        <Image
                          src={item.thumbnailUrl}
                          alt={item.name}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      </Link>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/product/${item.slug}`}
                            onClick={() => setCartOpen(false)}
                            className="line-clamp-1 text-sm font-semibold text-white hover:text-[#FDA4AF]"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId)}
                            aria-label={t(`Xóa ${item.name}`, `Remove ${item.name}`)}
                            className="text-[#9A96A6] transition hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-[#9A96A6]">
                          {item.categoryName}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#0E0C12]">
                            <button
                              type="button"
                              aria-label={t("Giảm số lượng", "Decrease quantity")}
                              onClick={() =>
                                updateQuantity(
                                  item.productId,
                                  item.quantity - 1
                                )
                              }
                              className="px-2 py-1 text-[#9A96A6] hover:text-white"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-7 text-center text-xs font-semibold text-white">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={t("Tăng số lượng", "Increase quantity")}
                              onClick={() =>
                                updateQuantity(
                                  item.productId,
                                  item.quantity + 1
                                )
                              }
                              className="px-2 py-1 text-[#9A96A6] hover:text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-white">
                            {formatMoney(item.priceCents * item.quantity, {
                              isFree: item.isFree,
                            })}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-white/[0.07] bg-[#0A080E] px-6 py-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#9A96A6]">
                    {t("Tạm tính", "Subtotal")}
                  </span>
                  <span className="font-display text-lg font-bold text-white">
                    {formatMoney(cartSubtotalCents, {
                      isFree: cartSubtotalCents === 0,
                      exact: true,
                    })}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#9A96A6]">
                  {t(
                    "Mã giảm giá & phương thức thanh toán áp dụng tại bước thanh toán.",
                    "Promo codes & payment options are applied at checkout."
                  )}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={() => setCartOpen(false)}
                    className="flex items-center justify-center rounded-xl border border-white/10 bg-[#141118] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-[#E11D48]/50"
                  >
                    {t("Xem Giỏ Hàng", "View Cart")}
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={() => setCartOpen(false)}
                    className="btn-crimson-glow flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                  >
                    {t("Thanh Toán", "Checkout")}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
