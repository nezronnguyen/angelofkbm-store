import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPublicSiteConfig } from "@/lib/data/marketplace";
import { formatCurrencyExact, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ email?: string }>;
}) {
  if (!isDatabaseConfigured()) {
    notFound();
  }

  const { orderNumber } = await params;
  const { email } = await searchParams;
  const [user, siteConfig] = await Promise.all([
    getAuthenticatedUser(),
    getPublicSiteConfig(),
  ]);

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: true, payment: true },
  });

  if (!order) notFound();

  const isAuthorized =
    user?.role === "ADMIN" ||
    (user && order.userId === user.id) ||
    (email && email.toLowerCase() === order.customerEmail.toLowerCase());

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">
          Sign In Required to View Order
        </h1>
        <p className="mt-2 text-sm text-[#9295A5]">
          Order details are protected. Please sign in with the account that
          placed order <code>{orderNumber}</code>.
        </p>
        <Link
          href={`/auth/signin?callbackUrl=/orders/${encodeURIComponent(orderNumber)}`}
          className="mt-6 inline-flex rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const isPaid = order.payment?.status === "PAID" || order.totalCents === 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-7 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-6">
          <div className="flex items-center gap-3">
            {isPaid ? (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <Clock className="h-6 w-6" />
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
                Order Confirmation
              </p>
              <h1 className="font-display text-2xl font-bold text-white">
                {order.orderNumber}
              </h1>
            </div>
          </div>

          <span
            className={`rounded-full px-3.5 py-1 text-xs font-bold uppercase ${
              isPaid
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35"
                : "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/35"
            }`}
          >
            Payment: {order.payment?.status || "PENDING"}
          </span>
        </div>

        {/* Status Explanation */}
        <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#08090D] p-5 text-sm">
          {isPaid ? (
            <p className="text-emerald-300">
              Payment verified! Your digital entitlements are unlocked inside
              your User Dashboard.
            </p>
          ) : (
            <div className="space-y-2 text-[#D6D8E4]">
              <p className="font-semibold text-white">
                Next Step: Complete Payment Verification
              </p>
              <p className="text-xs leading-relaxed text-[#9295A5]">
                Your order is currently marked <strong>PENDING</strong> until
                payment confirmation is verified. Open a Discord Store Ticket
                with Order ID <code className="text-white">{order.orderNumber}</code>{" "}
                or complete your bank transfer using that Order ID as the
                reference memo.
              </p>
              {siteConfig.manualBankConfigured && (
                <div className="mt-3 rounded-xl border border-white/10 bg-[#11131B] p-3 text-xs">
                  <p>Bank: {siteConfig.manualBankName}</p>
                  <p>Account Name: {siteConfig.manualBankAccountName}</p>
                  <p>Account Number: {siteConfig.manualBankAccountNumber}</p>
                  <p className="mt-1 text-[#C4B5FD]">
                    Memo: {order.orderNumber}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Order Items */}
        <div className="mt-6">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#9295A5]">
            Ordered Items
          </h2>
          <ul className="mt-3 divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-[#171923] px-4">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-white">{item.productName}</p>
                  <p className="text-xs text-[#9295A5]">Qty {item.quantity}</p>
                </div>
                <span className="font-semibold text-white">
                  {formatCurrencyExact(item.unitPriceCents * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-[#9295A5]">
            <span>Placed on {formatDate(order.createdAt)}</span>
            <span className="text-base font-bold text-white">
              Total: {formatCurrencyExact(order.totalCents)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-5 py-3 text-sm font-semibold text-white hover:bg-[#5558E6]"
          >
            <MessageSquare className="h-4 w-4" />
            Verify Order in Discord Ticket
            <ArrowUpRight className="h-4 w-4" />
          </a>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171923] px-5 py-3 text-sm font-semibold text-white hover:border-[#8B5CF6]"
          >
            <LayoutDashboard className="h-4 w-4 text-[#8B5CF6]" />
            Go to Dashboard
          </Link>
        </div>

        <p className="mt-6 flex items-center gap-2 text-[11px] text-[#9295A5]">
          <ShieldCheck className="h-4 w-4 text-[#8B5CF6]" />
          All payment states are verified strictly server-side by ANGELOFKBM
          STORE.
        </p>
      </div>
    </div>
  );
}
