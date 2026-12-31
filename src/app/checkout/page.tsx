"use client";

import React, { useEffect, useRef, useState } from "react";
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

  // Chỉ tự điền 1 lần khi tải session để người dùng có thể xóa/sửa thoải mái
  const prefilledRef = useRef(false);

  // Trạng thái mã giảm giá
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
    if (session?.user && !prefilledRef.current) {
      prefilledRef.current = true;
      if (session.user.name) setCustomerName((prev) => prev || session.user.name || "");
      if (session.user.email) setCustomerEmail((prev) => prev || session.user.email || "");
      if (session.user.discordUsername) {
        setDiscordUsername((prev) => prev || session.user.discordUsername || "");
      }
    }
  }, [session]);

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
        setPromoError(data.error || "Mã giảm giá không hợp lệ hoặc đã hết hạn.");
      } else {
        setAppliedPromo({
          code: data.code,
          discountCents: data.discountCents,
          description: data.description,
        });
      }
    } catch {
      setPromoError("Không thể kiểm tra mã giảm giá lúc này.");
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
            slug: item.slug,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể tạo đơn hàng lúc này.");
        setSubmitting(false);
        return;
      }

      clearCart();
      router.push(
        `/orders/${encodeURIComponent(data.order.orderNumber)}?email=${encodeURIComponent(customerEmail)}`
      );
    } catch {
      setError("Lỗi kết nối mạng khi tạo đơn hàng. Vui lòng thử lại.");
      setSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-white">
          Giỏ hàng của bạn đang trống
        </h1>
        <p className="mt-2 text-sm text-[#9295A5]">
          Hãy thêm sản phẩm từ gian hàng trước khi tiến hành thanh toán.
        </p>
        <Link
          href="/store"
          className="btn-crimson-glow mt-6 inline-flex rounded-xl px-5 py-3 text-sm font-semibold text-white"
        >
          Khám Phá Gian Hàng
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-chrome font-display text-3xl font-bold">
        Thanh Toán Đơn Hàng
      </h1>
      <p className="mt-1 text-sm text-[#9295A5]">
        Tạo mã đơn hàng chính thức của ANGELOFBKM STUDIO và xác nhận thanh toán
        minh bạch trực tiếp trên máy chủ.
      </p>

      {!siteConfig.databaseConnected && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold text-white">
              Cơ sở dữ liệu PostgreSQL chưa được kết nối
            </p>
            <p className="mt-1 leading-relaxed">
              Website đang chạy ở chế độ xem trước chưa có{" "}
              <code>DATABASE_URL</code> thật. Để tạo đơn hàng lưu trên Web cần
              gắn PostgreSQL trên Vercel, hoặc bạn có thể đặt hàng &amp; thanh
              toán VietQR 24/7 ngay tại{" "}
              <a
                href={siteConfig.discordTicketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                Kênh Mở Ticket Discord ANGELOFBKM STUDIO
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
        {/* Cột trái: Thông tin khách hàng & Phương thức thanh toán */}
        <div className="space-y-6 lg:col-span-7">
          {/* Thông tin khách hàng */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#0E0C12] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              1. Thông Tin Khách Hàng &amp; Discord
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-[#D6D8E4]">
                  Họ Tên hoặc Biệt Danh *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="VD: Nguyễn Văn A"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#D6D8E4]">
                  Địa Chỉ Email *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="ban@domain.com"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Tên Discord (Khuyến nghị để hỗ trợ Ticket &amp; nhận Role Khách Hàng)
              </label>
              <input
                type="text"
                value={discordUsername}
                onChange={(e) => setDiscordUsername(e.target.value)}
                placeholder="VD: angel_player"
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Ghi Chú Đơn Hàng (Framework Server, tên tài khoản công khai, yêu cầu thêm...)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tùy chọn: ghi rõ Framework (QBOX/QBCore/ESX/Paper) hoặc tên nhân vật Roblox (KHÔNG nhập mật khẩu hay cookie)..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#060609] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </section>

          {/* Phương thức thanh toán */}
          {!isFreeOrder && (
            <section className="rounded-2xl border border-white/[0.08] bg-[#0E0C12] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                2. Phương Thức Thanh Toán
              </h2>
              <p className="mt-1 text-xs text-[#9295A5]">
                Đơn hàng sẽ ở trạng thái{" "}
                <strong className="text-white">Chờ xác nhận</strong> cho đến khi
                giao dịch được xác thực phía máy chủ.
              </p>

              <div className="mt-4 space-y-3">
                {/* Chuyển khoản ngân hàng */}
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition",
                    paymentMethod === "MANUAL_BANK_TRANSFER"
                      ? "border-[#E11D48] bg-[#E11D48]/10"
                      : "border-white/10 bg-[#141118] hover:border-white/20"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "MANUAL_BANK_TRANSFER"}
                    onChange={() => setPaymentMethod("MANUAL_BANK_TRANSFER")}
                    className="mt-1 accent-[#E11D48]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Building2 className="h-4 w-4 text-[#E11D48]" />
                      Chuyển Khoản Ngân Hàng (VietQR / Xác Thực)
                    </div>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      Chuyển khoản đúng số tiền kèm Mã Đơn Hàng trong nội dung.
                      Sau khi xác nhận sẽ mở khóa tải file &amp; tự động cấp
                      Role Khách Hàng Discord.
                    </p>

                    {paymentMethod === "MANUAL_BANK_TRANSFER" && (
                      <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-[#060609] p-3.5 text-xs">
                        {siteConfig.manualBankConfigured ? (
                          <div className="space-y-1 text-[#D6D8E4]">
                            <p>
                              <span className="text-[#9295A5]">Ngân hàng:</span>{" "}
                              <strong>{siteConfig.manualBankName}</strong>
                            </p>
                            <p>
                              <span className="text-[#9295A5]">Chủ tài khoản:</span>{" "}
                              <strong>{siteConfig.manualBankAccountName}</strong>
                            </p>
                            <p>
                              <span className="text-[#9295A5]">
                                Số tài khoản:
                              </span>{" "}
                              <strong>{siteConfig.manualBankAccountNumber}</strong>
                            </p>
                          </div>
                        ) : (
                          <p className="text-amber-200">
                            Thông tin tài khoản ngân hàng chưa được cấu hình
                            trong Admin. Hãy tạo đơn để giữ Mã Đơn Hàng và nhận
                            mã VietQR trực tiếp trong Ticket Discord.
                          </p>
                        )}
                        <div>
                          <label className="text-[11px] font-semibold text-[#D6D8E4]">
                            Mã Giao Dịch Ngân Hàng (Tùy chọn — có thể gửi sau khi tạo đơn)
                          </label>
                          <input
                            type="text"
                            value={transferReference}
                            onChange={(e) =>
                              setTransferReference(e.target.value)
                            }
                            placeholder="VD: FT26365..."
                            className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#0E0C12] px-3 text-xs text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </label>

                {/* Mua qua Ticket Discord */}
                <label
                  className={cn(
                    "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition",
                    paymentMethod === "DISCORD_TICKET"
                      ? "border-[#DC2626] bg-[#DC2626]/10"
                      : "border-white/10 bg-[#141118] hover:border-white/20"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "DISCORD_TICKET"}
                    onChange={() => setPaymentMethod("DISCORD_TICKET")}
                    className="mt-1 accent-[#DC2626]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Ticket className="h-4 w-4 text-[#DC2626]" />
                      Thanh Toán Trực Tiếp Qua Ticket Discord
                    </div>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      Tạo mã đơn chờ xử lý rồi vào Ticket Discord để nhận mã
                      VietQR tự động hoặc báo giá combo cùng Staff.
                    </p>
                  </div>
                </label>

                {/* Cổng thanh toán tự động */}
                <label
                  className={cn(
                    "flex items-start gap-3.5 rounded-2xl border p-4 transition",
                    !siteConfig.paymentGatewayConfigured
                      ? "cursor-not-allowed border-white/[0.06] bg-[#141118]/50 opacity-65"
                      : paymentMethod === "PAYMENT_GATEWAY"
                        ? "cursor-pointer border-[#E11D48] bg-[#E11D48]/10"
                        : "cursor-pointer border-white/10 bg-[#141118]"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    disabled={!siteConfig.paymentGatewayConfigured}
                    checked={paymentMethod === "PAYMENT_GATEWAY"}
                    onChange={() => setPaymentMethod("PAYMENT_GATEWAY")}
                    className="mt-1 accent-[#E11D48]"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                      <CreditCard className="h-4 w-4 text-[#E11D48]" />
                      Cổng Thanh Toán Tự Động (Thẻ / Webhook)
                      {!siteConfig.paymentGatewayConfigured && (
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#9295A5]">
                          Chưa kích hoạt
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      {siteConfig.paymentGatewayConfigured
                        ? "Xác nhận giao dịch tự động tức thì qua Webhook bảo mật."
                        : "Chưa cấu hình PAYMENT_SECRET_KEY trên máy chủ — vui lòng dùng Chuyển Khoản hoặc Ticket Discord."}
                    </p>
                  </div>
                </label>
              </div>
            </section>
          )}
        </div>

        {/* Cột phải: Tóm tắt đơn hàng & Mã giảm giá */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-white/[0.08] bg-[#0E0C12] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Tóm Tắt Đơn Hàng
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
                      SL: {item.quantity} • {item.categoryName}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-white">
                    {formatPrice(item.priceCents * item.quantity, item.isFree)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Nhập mã giảm giá */}
            <div className="mt-4 border-t border-white/[0.07] pt-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#D6D8E4]">
                <Tag className="h-3.5 w-3.5 text-[#E11D48]" />
                Mã Giảm Giá / Ưu Đãi
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="VD: ANGEL15"
                  className="h-10 flex-1 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs uppercase text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={validatingPromo}
                  className="rounded-xl border border-white/10 bg-[#141118] px-4 text-xs font-semibold text-white hover:border-[#E11D48]"
                >
                  {validatingPromo ? "..." : "Áp dụng"}
                </button>
              </div>
              {promoError && (
                <p className="mt-1.5 text-xs text-red-400">{promoError}</p>
              )}
              {appliedPromo && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Đã áp dụng mã <strong>{appliedPromo.code}</strong> (-
                  {formatCurrencyExact(appliedPromo.discountCents)})
                </p>
              )}
            </div>

            {/* Tổng tiền */}
            <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-4 text-sm">
              <div className="flex justify-between text-[#9295A5]">
                <span>Tạm tính</span>
                <span className="text-white">
                  {formatCurrencyExact(cartSubtotalCents)}
                </span>
              </div>
              {discountCents > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Giảm giá ({appliedPromo?.code})</span>
                  <span>-{formatCurrencyExact(discountCents)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/[0.07] pt-3 text-base font-bold text-white">
                <span>Tổng Thanh Toán</span>
                <span className="font-display text-xl">
                  {isFreeOrder ? "MIỄN PHÍ" : formatCurrencyExact(finalTotalCents)}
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
              disabled={submitting || !siteConfig.databaseConnected}
              className="btn-crimson-glow mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {isFreeOrder
                ? "Nhận Đơn Miễn Phí"
                : "Tạo Đơn Hàng & Chuyển Sang Xác Nhận"}
            </button>

            <p className="mt-3 text-center text-[11px] text-[#9295A5]">
              Bảo mật tuyệt đối: đơn hàng trả phí chỉ mở khóa sau khi hệ thống
              xác nhận thanh toán thành công.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
