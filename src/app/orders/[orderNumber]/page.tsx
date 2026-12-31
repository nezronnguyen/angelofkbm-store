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
import { prisma, checkDatabaseConnection } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPublicSiteConfig } from "@/lib/data/marketplace";
import { formatDateLocalized, formatMoney, tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ email?: string }>;
}) {
  const dbReady = await checkDatabaseConnection();
  if (!dbReady) {
    notFound();
  }

  const { orderNumber } = await params;
  const { email } = await searchParams;
  const [user, siteConfig, prefs] = await Promise.all([
    getAuthenticatedUser(),
    getPublicSiteConfig(),
    getServerPreferences(),
  ]);
  const { locale, currency } = prefs;
  const t = (vi: string, en: string) => tr(locale, vi, en);

  let order = null;
  try {
    order = await prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true, payment: true },
    });
  } catch {
    notFound();
  }

  if (!order) notFound();

  const isAuthorized =
    user?.role === "ADMIN" ||
    (user && order.userId === user.id) ||
    (email && email.toLowerCase() === order.customerEmail.toLowerCase());

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">
          {t("Cần Đăng Nhập Để Xem Đơn Hàng", "Sign In Required")}
        </h1>
        <p className="mt-2 text-sm text-[#9A96A6]">
          {t(
            "Thông tin đơn hàng được bảo mật. Vui lòng đăng nhập đúng tài khoản đã đặt đơn ",
            "Order details are private. Sign in with the account that placed "
          )}
          <code>{orderNumber}</code>.
        </p>
        <Link
          href={`/auth/signin?callbackUrl=/orders/${encodeURIComponent(orderNumber)}`}
          className="btn-crimson-glow mt-6 inline-flex rounded-xl px-5 py-3 text-sm font-semibold text-white"
        >
          {t("Đăng Nhập", "Sign In")}
        </Link>
      </div>
    );
  }

  const isPaid = order.payment?.status === "PAID" || order.totalCents === 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-7 sm:p-10">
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
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A96A6]">
                {t("Xác Nhận Đơn Hàng", "Order Confirmation")}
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
            {t("Thanh toán:", "Payment:")}{" "}
            {isPaid
              ? t("ĐÃ THANH TOÁN", "PAID")
              : t("CHỜ XÁC NHẬN", "PENDING")}
          </span>
        </div>

        <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#060609] p-5 text-sm">
          {isPaid ? (
            <p className="text-emerald-300">
              {t(
                "Thanh toán đã được xác nhận! Bạn có thể tải sản phẩm ngay trong trang Tài Khoản hoặc nhận bàn giao tại Discord Ticket.",
                "Payment verified! Access your downloads inside your User Dashboard or via Discord Ticket."
              )}
            </p>
          ) : (
            <div className="space-y-2 text-[#D6D8E4]">
              <p className="font-semibold text-white">
                {t(
                  "Bước tiếp theo: Hoàn tất thanh toán & xác nhận đơn",
                  "Next Step: Complete Payment Verification"
                )}
              </p>
              <p className="text-xs leading-relaxed text-[#9A96A6]">
                {t(
                  "Đơn hàng đang ở trạng thái CHỜ XÁC NHẬN. Hãy mở Ticket Mua Hàng trên Discord và gửi mã đơn ",
                  "Your order is PENDING. Open a Discord Purchase Ticket with Order ID "
                )}
                <code className="text-white">{order.orderNumber}</code>{" "}
                {t(
                  "hoặc chuyển khoản theo thông tin bên dưới kèm đúng nội dung mã đơn.",
                  "or transfer using the bank details below with your exact Order ID."
                )}
              </p>
              {siteConfig.manualBankConfigured && (
                <div className="mt-3 rounded-xl border border-white/10 bg-[#0E0C12] p-3 text-xs">
                  <p>
                    {t("Ngân hàng:", "Bank:")} {siteConfig.manualBankName}
                  </p>
                  <p>
                    {t("Chủ tài khoản:", "Account Holder:")}{" "}
                    {siteConfig.manualBankAccountName}
                  </p>
                  <p>
                    {t("Số tài khoản:", "Account Number:")}{" "}
                    {siteConfig.manualBankAccountNumber}
                  </p>
                  <p className="mt-1 text-[#FDA4AF]">
                    {t("Nội dung chuyển khoản:", "Transfer Memo:")}{" "}
                    {order.orderNumber}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-6">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#9A96A6]">
            {t("Danh Sách Sản Phẩm", "Order Items")}
          </h2>
          <ul className="mt-3 divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06] bg-[#141118] px-4">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-white">{item.productName}</p>
                  <p className="text-xs text-[#9A96A6]">
                    {t("SL", "Qty")}: {item.quantity}
                  </p>
                </div>
                <span className="font-semibold text-white">
                  {formatMoney(
                    item.unitPriceCents * item.quantity,
                    currency,
                    locale,
                    { exact: true }
                  )}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-[#9A96A6]">
            <span>
              {t("Ngày đặt:", "Placed:")}{" "}
              {formatDateLocalized(order.createdAt, locale)}
            </span>
            <span className="text-base font-bold text-white">
              {t("Tổng cộng:", "Total:")}{" "}
              {formatMoney(order.totalCents, currency, locale, { exact: true })}
            </span>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
          >
            <MessageSquare className="h-4 w-4" />
            {t("Xác Nhận Đơn Qua Discord Ticket", "Verify via Discord Ticket")}
            <ArrowUpRight className="h-4 w-4" />
          </a>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141118] px-5 py-3 text-sm font-semibold text-white hover:border-[#E11D48]"
          >
            <LayoutDashboard className="h-4 w-4 text-[#E11D48]" />
            {t("Về Trang Tài Khoản", "Go to Dashboard")}
          </Link>
        </div>

        <p className="mt-6 flex items-center gap-2 text-[11px] text-[#9A96A6]">
          <ShieldCheck className="h-4 w-4 text-[#E11D48]" />
          {t(
            "Mọi giao dịch đều được xác minh tự động phía máy chủ bởi ANGELOFBKM STUDIO.",
            "All transactions are verified server-side by ANGELOFBKM STUDIO."
          )}
        </p>
      </div>
    </div>
  );
}
