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
import { formatPrice } from "@/lib/utils";

export default function CartPage() {
  const {
    cart,
    cartSubtotalCents,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useStore();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-[#9295A5]">
            Review your selected releases before proceeding to verified
            checkout.
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-[#9295A5] hover:text-red-400"
          >
            Clear Cart
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-white/[0.07] bg-[#11131B] px-6 py-20 text-center">
          <ShoppingBag className="h-10 w-10 text-[#9295A5]" />
          <h2 className="mt-4 font-display text-xl font-bold text-white">
            Your cart is empty
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-[#9295A5]">
            Browse FiveM resources, Minecraft modpacks, safe Roblox services,
            and Discord exclusives.
          </p>
          <Link
            href="/store"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white hover:bg-[#7C3AED]"
          >
            Explore Marketplace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#11131B] p-4 sm:flex-row sm:items-center"
              >
                <Link
                  href={`/product/${item.slug}`}
                  className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-[#08090D] sm:w-36"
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
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8B5CF6]">
                      {item.categoryName}
                    </span>
                    <Link
                      href={`/product/${item.slug}`}
                      className="mt-0.5 block font-display text-base font-bold text-white hover:text-[#C4B5FD]"
                    >
                      {item.name}
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#08090D]">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity - 1)
                        }
                        className="px-3 py-1.5 text-[#9295A5] hover:text-white"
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
                        className="px-3 py-1.5 text-[#9295A5] hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-display text-lg font-bold text-white">
                        {formatPrice(
                          item.priceCents * item.quantity,
                          item.isFree
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="rounded-lg p-1.5 text-[#9295A5] hover:bg-red-500/10 hover:text-red-400"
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
            <div className="sticky top-24 rounded-2xl border border-white/[0.08] bg-[#11131B] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Order Summary
              </h2>
              <div className="mt-4 space-y-2.5 border-b border-white/[0.07] pb-4 text-sm">
                <div className="flex justify-between text-[#9295A5]">
                  <span>Items ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="text-white">
                    {formatPrice(cartSubtotalCents, cartSubtotalCents === 0)}
                  </span>
                </div>
                <div className="flex justify-between text-[#9295A5]">
                  <span>Promo Code</span>
                  <span className="text-xs text-[#C4B5FD]">
                    Applied at checkout
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  Estimated Total
                </span>
                <span className="font-display text-2xl font-bold text-white">
                  {formatPrice(cartSubtotalCents, cartSubtotalCents === 0)}
                </span>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] py-3.5 text-sm font-semibold text-white transition hover:bg-[#7C3AED]"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/store"
                className="mt-3 block text-center text-xs font-medium text-[#9295A5] hover:text-white"
              >
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
