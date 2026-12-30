"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Tag,
  Ticket,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { cn, formatCurrencyExact, formatPrice } from "@/lib/utils";

type MethodOption = "MANUAL_BANK_TRANSFER" | "DISCORD_TICKET" | "PAYMENT_GATEWAY";

export default function CheckoutPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { cart, cartSubtotalCents, clearCart, siteConfig } = useStore();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [discordUsername, setDiscordUsername] = useState("");
  const [notes, setNotes] = useState("");
  const [transferReference, setTransferReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<MethodOption>(
    "MANUAL_BANK_TRANSFER"
  );

  // Promo code state
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountCents: number;
    description?: string | null;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user) {
      if (!customerName && session.user.name) setCustomerName(session.user.name);
      if (!customerEmail && session.user.email)
        setCustomerEmail(session.user.email);
      if (!discordUsername && session.user.discordUsername)
        setDiscordUsername(session.user.discordUsername);
    }
  }, [session, customerName, customerEmail, discordUsername]);

  const discountCents = appliedPromo?.discountCents ?? 0;
  const finalTotalCents = Math.max(0, cartSubtotalCents - discountCents);
  const isFreeOrder = finalTotalCents === 0;

  async function handleApplyPromo() {
    if (!promoInput.trim()) return;
    setValidatingPromo(true);
    setPromoError(null);

    try {
      const res = await fetch("/api/discounts/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: promoInput.trim(),
          subtotalCents: cartSubtotalCents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        setPromoError(data.error || "Invalid discount code.");
      } else {
        setAppliedPromo({
          code: data.code,
          discountCents: data.discountCents,
          description: data.description,
        });
      }
    } catch {
      setPromoError("Could not validate promo code.");
    } finally {
      setValidatingPromo(false);
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          discordUsername,
          paymentMethod: isFreeOrder ? "FREE" : paymentMethod,
          transferReference,
          discountCode: appliedPromo?.code || "",
          notes,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create order.");
        setSubmitting(false);
        return;
      }

      clearCart();
      router.push(
        `/orders/${encodeURIComponent(data.order.orderNumber)}?email=${encodeURIComponent(customerEmail)}`
      );
    } catch {
      setError("Network error while creating order.");
      setSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">
          Your cart is empty
        </h1>
        <p className="mt-2 text-sm text-[#9295A5]">
          Add items from the marketplace before checking out.
        </p>
        <Link
          href="/store"
          className="mt-6 inline-flex rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white"
        >
          Browse Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-white">
        Verified Checkout
      </h1>
      <p className="mt-1 text-sm text-[#9295A5]">
        Generate an official ANGELOFKBM STORE Order ID with transparent,
        server-verified payment confirmation.
      </p>

      {!siteConfig.databaseConnected && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold text-white">
              PostgreSQL Database Not Connected Yet
            </p>
            <p className="mt-1 leading-relaxed">
              This deployment is currently running without a configured{" "}
              <code>DATABASE_URL</code>. Order creation requires PostgreSQL to
              persist Order IDs and verify payments safely. You can also place
              orders directly via our{" "}
              <a
                href={siteConfig.discordTicketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                Discord Store Ticket Channel
              </a>
              .
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handlePlaceOrder}
        className="mt-8 grid gap-8 lg:grid-cols-12"
      >
        {/* Left: Customer Info & Payment Architecture */}
        <div className="space-y-6 lg:col-span-7">
          {/* Customer Details */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#11131B] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              1. Customer &amp; Discord Details
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-[#D6D8E4]">
                  Full Name or Handle *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#D6D8E4]">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Discord Username (Recommended for Ticket &amp; Role Sync)
              </label>
              <input
                type="text"
                value={discordUsername}
                onChange={(e) => setDiscordUsername(e.target.value)}
                placeholder="e.g. player_dev"
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Order Notes (Server Framework, Target Roblox Username, etc.)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional: specify framework (QBOX/ESX/Paper) or public Roblox username (NEVER enter passwords or cookies)..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#08090D] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          </section>

          {/* Payment Method */}
          {!isFreeOrder && (
            <section className="rounded-2xl border border-white/[0.08] bg-[#11131B] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                2. Payment Method
              </h2>
              <p className="mt-1 text-xs text-[#9295A5]">
                Orders remain <strong className="text-white">Pending</strong>{" "}
                until payment confirmation is verified server-side.
              </p>

              <div className="mt-4 space-y-3">
                {/* Manual Bank Transfer */}
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition",
                    paymentMethod === "MANUAL_BANK_TRANSFER"
                      ? "border-[#8B5CF6] bg-[#8B5CF6]/10"
                      : "border-white/10 bg-[#171923] hover:border-white/20"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "MANUAL_BANK_TRANSFER"}
                    onChange={() => setPaymentMethod("MANUAL_BANK_TRANSFER")}
                    className="mt-1 accent-[#8B5CF6]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Building2 className="h-4 w-4 text-[#8B5CF6]" />
                      Manual Bank Transfer (Verified)
                    </div>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      Transfer exact order total using your generated Order ID as
                      memo. Admin verification unlocks downloads and Discord
                      role.
                    </p>

                    {paymentMethod === "MANUAL_BANK_TRANSFER" && (
                      <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-[#08090D] p-3.5 text-xs">
                        {siteConfig.manualBankConfigured ? (
                          <div className="space-y-1 text-[#D6D8E4]">
                            <p>
                              <span className="text-[#9295A5]">Bank:</span>{" "}
                              <strong>{siteConfig.manualBankName}</strong>
                            </p>
                            <p>
                              <span className="text-[#9295A5]">Account Name:</span>{" "}
                              <strong>{siteConfig.manualBankAccountName}</strong>
                            </p>
                            <p>
                              <span className="text-[#9295A5]">
                                Account Number:
                              </span>{" "}
                              <strong>{siteConfig.manualBankAccountNumber}</strong>
                            </p>
                          </div>
                        ) : (
                          <p className="text-amber-200">
                            Manual bank account details are pending configuration
                            in Admin Settings / environment variables. Place your
                            order to lock your Order ID and receive verified bank
                            details via Discord Ticket.
                          </p>
                        )}
                        <div>
                          <label className="text-[11px] font-semibold text-[#D6D8E4]">
                            Bank Transfer Reference (Optional if paying after
                            Order ID generation)
                          </label>
                          <input
                            type="text"
                            value={transferReference}
                            onChange={(e) =>
                              setTransferReference(e.target.value)
                            }
                            placeholder="Transaction ID / receipt reference"
                            className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#11131B] px-3 text-xs text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </label>

                {/* Discord Ticket Checkout */}
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition",
                    paymentMethod === "DISCORD_TICKET"
                      ? "border-[#6366F1] bg-[#6366F1]/10"
                      : "border-white/10 bg-[#171923] hover:border-white/20"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "DISCORD_TICKET"}
                    onChange={() => setPaymentMethod("DISCORD_TICKET")}
                    className="mt-1 accent-[#6366F1]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Ticket className="h-4 w-4 text-[#6366F1]" />
                      Discord Store Ticket Checkout
                    </div>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      Create a pending order ID and complete regional payment or
                      bundle verification directly with staff inside Discord.
                    </p>
                  </div>
                </label>

                {/* Automated Payment Gateway */}
                <label
                  className={cn(
                    "flex items-start gap-3.5 rounded-2xl border p-4 transition",
                    !siteConfig.paymentGatewayConfigured
                      ? "cursor-not-allowed border-white/[0.06] bg-[#171923]/50 opacity-65"
                      : paymentMethod === "PAYMENT_GATEWAY"
                        ? "cursor-pointer border-[#8B5CF6] bg-[#8B5CF6]/10"
                        : "cursor-pointer border-white/10 bg-[#171923]"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    disabled={!siteConfig.paymentGatewayConfigured}
                    checked={paymentMethod === "PAYMENT_GATEWAY"}
                    onChange={() => setPaymentMethod("PAYMENT_GATEWAY")}
                    className="mt-1 accent-[#8B5CF6]"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                      <CreditCard className="h-4 w-4 text-[#8B5CF6]" />
                      Automated Card / Payment Gateway
                      {!siteConfig.paymentGatewayConfigured && (
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#9295A5]">
                          Awaiting Gateway Credentials
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      {siteConfig.paymentGatewayConfigured
                        ? "Signed webhook verification for instant automated fulfillment."
                        : "Set PAYMENT_SECRET_KEY & PAYMENT_WEBHOOK_SECRET in server environment to enable automated card checkout."}
                    </p>
                  </div>
                </label>
              </div>
            </section>
          )}
        </div>

        {/* Right: Order Summary & Promo Code */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-white/[0.08] bg-[#11131B] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Order Summary
            </h2>

            <ul className="mt-4 divide-y divide-white/[0.06]">
              {cart.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#9295A5]">
                      Qty {item.quantity} • {item.categoryName}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-white">
                    {formatPrice(item.priceCents * item.quantity, item.isFree)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Promo Code Input */}
            <div className="mt-4 border-t border-white/[0.07] pt-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#D6D8E4]">
                <Tag className="h-3.5 w-3.5 text-[#8B5CF6]" />
                Promo / Discount Code
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="e.g. ANGEL15"
                  className="h-10 flex-1 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs uppercase text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={validatingPromo}
                  className="rounded-xl border border-white/10 bg-[#171923] px-4 text-xs font-semibold text-white hover:border-[#8B5CF6]"
                >
                  {validatingPromo ? "..." : "Apply"}
                </button>
              </div>
              {promoError && (
                <p className="mt-1.5 text-xs text-red-400">{promoError}</p>
              )}
              {appliedPromo && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Code <strong>{appliedPromo.code}</strong> applied (-
                  {formatCurrencyExact(appliedPromo.discountCents)})
                </p>
              )}
            </div>

            {/* Totals */}
            <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-4 text-sm">
              <div className="flex justify-between text-[#9295A5]">
                <span>Subtotal</span>
                <span className="text-white">
                  {formatCurrencyExact(cartSubtotalCents)}
                </span>
              </div>
              {discountCents > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({appliedPromo?.code})</span>
                  <span>-{formatCurrencyExact(discountCents)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/[0.07] pt-3 text-base font-bold text-white">
                <span>Total Due</span>
                <span className="font-display text-xl">
                  {isFreeOrder ? "FREE" : formatCurrencyExact(finalTotalCents)}
                </span>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] py-3.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.3)] transition hover:bg-[#7C3AED] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {isFreeOrder
                ? "Claim Free Order"
                : "Create Order & Proceed to Verification"}
            </button>

            <p className="mt-3 text-center text-[11px] text-[#9295A5]">
              Zero fake confirmations: paid orders unlock strictly upon verified
              payment confirmation.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
