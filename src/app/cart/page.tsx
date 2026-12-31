"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export default function CartPage() {
  const {
    cart,
    cartSubtotalCents,
    updateQuantity,
    removeFromCart,
    clearCart,
    formatMoney,
    t,
  } = useStore();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-chrome font-display text-3xl font-bold">
            {t("Giỏ Hàng", "Shopping Cart")}
          </h1>
          <p className="mt-1 text-sm text-[#9A96A6]">
            {t(
              "Kiểm tra lại các sản phẩm đã chọn trước khi chuyển sang bước thanh toán.",
              "Review your selected releases before proceeding to verified checkout."
            )}
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-[#9A96A6] hover:text-red-400"
          >
            {t("Xóa toàn bộ giỏ", "Clear cart")}
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-white/[0.07] bg-[#0E0C12] px-6 py-20 text-center">
          <ShoppingBag className="h-10 w-10 text-[#9A96A6]" />
          <h2 className="mt-4 font-display text-xl font-bold text-white">
            {t("Giỏ hàng của bạn đang trống", "Your cart is empty")}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-[#9A96A6]">
            {t(
              "Khám phá kho tài nguyên FiveM, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê uy tín.",
              "Browse FiveM Scripts, Launchers, Minecraft Modpacks, Discord Bots & Boosting Services."
            )}
          </p>
          <Link
            href="/store"
            className="btn-crimson-glow mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
          >
            {t("Khám Phá Gian Hàng", "Browse Store")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-4 sm:flex-row sm:items-center"
              >
                <Link
                  href={`/product/${item.slug}`}
                  className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-[#060609] sm:w-36"
                >
                  <Image
                    src={item.thumbnailUrl}
                    alt={item.name}
                    fill
                    sizes="144px"
                    className="object-cover"
                  />
                </Link>
                <div className="flex flex-1 flex-col justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF1E42]">
                      {item.categoryName}
                    </span>
                    <Link
                      href={`/product/${item.slug}`}
                      className="mt-0.5 block font-display text-base font-bold text-white hover:text-[#FDA4AF]"
                    >
                      {item.name}
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#060609]">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity - 1)
                        }
                        className="px-3 py-1.5 text-[#9A96A6] hover:text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-bold text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity + 1)
                        }
                        className="px-3 py-1.5 text-[#9A96A6] hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-display text-lg font-bold text-white">
                        {formatMoney(item.priceCents * item.quantity, {
                          isFree: item.isFree,
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="rounded-lg p-1.5 text-[#9A96A6] hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-28 rounded-2xl border border-white/[0.08] bg-[#0E0C12] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                {t("Tóm Tắt Đơn Hàng", "Order Summary")}
              </h2>
              <div className="mt-4 space-y-2.5 border-b border-white/[0.07] pb-4 text-sm">
                <div className="flex justify-between text-[#9A96A6]">
                  <span>
                    {t("Sản phẩm", "Items")} (
                    {cart.reduce((s, i) => s + i.quantity, 0)})
                  </span>
                  <span className="text-white">
                    {formatMoney(cartSubtotalCents, {
                      isFree: cartSubtotalCents === 0,
                      exact: true,
                    })}
                  </span>
                </div>
                <div className="flex justify-between text-[#9A96A6]">
                  <span>{t("Mã giảm giá", "Promo code")}</span>
                  <span className="text-xs text-[#FDA4AF]">
                    {t("Nhập ở bước thanh toán", "Applied at checkout")}
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  {t("Tổng tạm tính", "Subtotal")}
                </span>
                <span className="font-display text-2xl font-bold text-white">
                  {formatMoney(cartSubtotalCents, {
                    isFree: cartSubtotalCents === 0,
                    exact: true,
                  })}
                </span>
              </div>

              <Link
                href="/checkout"
                className="btn-crimson-glow mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white"
              >
                {t("Tiến Hành Thanh Toán", "Proceed to Checkout")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/store"
                className="mt-3 block text-center text-xs font-medium text-[#9A96A6] hover:text-white"
              >
                {t("Tiếp tục xem sản phẩm", "Continue shopping")}
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
