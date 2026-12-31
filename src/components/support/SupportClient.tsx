"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  Ticket,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/lib/utils";

export function SupportClient() {
  const { siteConfig, locale, t } = useStore();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [email, setEmail] = useState("");
  const [discordUsername, setDiscordUsername] = useState("");
  const [category, setCategory] = useState("Order & Payment Verification");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">(
    "MEDIUM"
  );
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);

  const faqs =
    locale === "vi"
      ? [
          {
            q: "Sau khi thanh toán, tôi nhận sản phẩm FiveM / Minecraft / Discord Bot bằng cách nào?",
            a: "Ngay sau khi hệ thống xác minh giao dịch thành công (tự động qua VietQR/SePay hoặc Staff xác nhận trong Ticket), đơn hàng sẽ chuyển sang Đã thanh toán và mở khóa link tải trong Trang Tài Khoản, đồng thời Staff hỗ trợ bàn giao & cài đặt ngay trong Discord Ticket.",
          },
          {
            q: "Thanh toán Chuyển Khoản Ngân Hàng / VietQR hoạt động như thế nào?",
            a: "Khi đặt đơn trên Website hoặc mở Ticket Mua Hàng trên Discord, hệ thống cấp một Mã Đơn Hàng duy nhất (AOBKM-YYYYMMDD-XXXXXX). Bạn chỉ cần quét mã VietQR hoặc chuyển khoản kèm đúng mã đơn, hệ thống tự động đối soát và xuất hóa đơn điện tử.",
          },
          {
            q: "Dịch vụ Cày Thuê có cần đưa mật khẩu hay cookie tài khoản không?",
            a: "Không bao giờ. ANGELOFBKM STUDIO tuyệt đối không yêu cầu mật khẩu, mã 2FA hay cookie. Mọi dịch vụ cày thuê đều chơi co-op trực tiếp trong server riêng để tài khoản của bạn an toàn 100%.",
          },
          {
            q: "Các tài nguyên FiveM & Minecraft hỗ trợ những Framework / Loader nào?",
            a: "Mỗi sản phẩm FiveM đều ghi rõ tương thích ESX, QBCore, QBOX, OX hoặc Standalone. Các gói Minecraft đều ghi rõ hỗ trợ Forge, Fabric, NeoForge, Paper hoặc Spigot.",
          },
          {
            q: "Làm sao để liên kết Discord và tự động nhận Role Khách Hàng VIP?",
            a: "Bạn có thể đăng nhập trực tiếp bằng Discord hoặc cập nhật tên Discord tại Trang Tài Khoản. Khi hoàn tất mua hàng, hệ thống tự động cấp Role Khách Hàng và mở quyền truy cập các kênh cập nhật riêng.",
          },
          {
            q: "Tôi có thể đặt làm Script, Launcher, UI hoặc Discord Bot theo yêu cầu riêng không?",
            a: "Có! Hãy vào mục Dịch Vụ hoặc mở Ticket trực tiếp trên Discord ANGELOFBKM STUDIO để gửi mô tả yêu cầu và nhận báo giá chi tiết.",
          },
        ]
      : [
          {
            q: "How do I receive FiveM / Minecraft / Discord Bot releases after payment?",
            a: "Once payment is verified server-side (automatic VietQR/webhook or staff verification), secure downloads unlock inside your User Dashboard and staff assist with setup in Discord Ticket.",
          },
          {
            q: "How does Bank Transfer / VietQR verification work?",
            a: "Each order generates a unique Order ID (AOBKM-YYYYMMDD-XXXXXX). Include that Order ID in your bank transfer memo or scan the VietQR inside Discord Ticket for instant automated confirmation.",
          },
          {
            q: "Do Boosting services ever ask for passwords or cookies?",
            a: "Never. ANGELOFBKM STUDIO never asks for passwords, 2FA codes, or cookies. All sessions run live via private VIP co-op servers.",
          },
          {
            q: "Which FiveM & Minecraft frameworks are supported?",
            a: "Each FiveM release lists ESX, QBCore, QBOX, OX, or Standalone support. Minecraft releases specify Forge, Fabric, NeoForge, Paper, or Spigot.",
          },
          {
            q: "How do I link Discord for automatic Customer Role sync?",
            a: "Sign in with Discord OAuth2 or set your Discord handle inside your Dashboard. Verified purchases automatically assign your VIP Customer Role.",
          },
          {
            q: "Can I commission custom Scripts, Launchers, UI, or Discord Bots?",
            a: "Yes! Visit Services or open a Discord Ticket to share your requirements and receive a tailored studio quote.",
          },
        ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          discordUsername,
          category,
          priority,
          subject,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            t("Không thể tạo phiếu hỗ trợ lúc này.", "Could not create support ticket.")
        );
      } else {
        setCreatedTicket(data.ticket.ticketNumber);
        setSubject("");
        setMessage("");
      }
    } catch {
      setError(
        t("Lỗi mạng khi gửi phiếu hỗ trợ.", "Network error submitting support ticket.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-[#E11D48]/30 bg-[#0E0C12] p-8 sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDA4AF]">
          <HelpCircle className="h-3.5 w-3.5" />
          {t("Trung Tâm Hỗ Trợ 24/7", "24/7 Support Center")}
        </span>
        <h1 className="text-chrome mt-4 font-display text-3xl font-bold sm:text-4xl">
          {t("Chúng Tôi Có Thể Hỗ Trợ Gì Cho Bạn?", "How Can We Help You?")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#9A96A6] sm:text-base">
          {t(
            "Xem giải đáp nhanh các câu hỏi thường gặp về thanh toán, cài đặt sản phẩm hoặc gửi yêu cầu hỗ trợ trực tiếp cho đội ngũ ANGELOFBKM STUDIO.",
            "Browse answers on verified payments and installations, or open a ticket directly with ANGELOFBKM STUDIO."
          )}
        </p>

        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3.5 rounded-2xl border border-[#E11D48]/40 bg-[#E11D48]/10 p-4 transition hover:bg-[#E11D48]/20"
          >
            <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-[#FF1E42]" />
            <div>
              <p className="flex items-center gap-1 text-sm font-bold text-white">
                {t("Mở Ticket Discord (Nhanh nhất)", "Open Discord Ticket (Fastest)")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </p>
              <p className="mt-1 text-xs text-[#FECDD3]/80">
                {t(
                  "Hỗ trợ mua hàng, xác minh thanh toán, sửa lỗi kỹ thuật và hoàn tiền nhanh nhất 24/24.",
                  "Fastest 24/7 help for purchases, payment checks, tech support & refunds."
                )}
              </p>
            </div>
          </a>

          <a
            href={siteConfig.discordInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#141118] p-4 transition hover:border-[#E11D48]/50"
          >
            <MessageSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#FF1E42]" />
            <div>
              <p className="flex items-center gap-1 text-sm font-bold text-white">
                {t("Cộng Đồng Discord", "Discord Community")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </p>
              <p className="mt-1 text-xs text-[#9A96A6]">
                {t(
                  "Xem thông báo bản cập nhật, demo mới và nhận quà tặng thành viên.",
                  "Release updates, dev previews, and member giveaways."
                )}
              </p>
            </div>
          </a>

          <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#141118] p-4">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#FF1E42]" />
            <div>
              <p className="text-sm font-bold text-white">
                {t("Email Hỗ Trợ", "Support Email")}
              </p>
              <p className="mt-1 text-xs text-[#9A96A6]">
                support@angelofbkm.store —{" "}
                {t("ghi kèm Mã Đơn Hàng để xử lý nhanh.", "include your Order ID for faster lookup.")}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-12 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="text-chrome font-display text-2xl font-bold">
            {t("Câu Hỏi Thường Gặp (FAQ)", "Frequently Asked Questions")}
          </h2>
          <div className="mt-5 space-y-3">
            {faqs.map((item, idx) => {
              const open = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0E0C12]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIdx(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="font-display text-sm font-semibold text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-[#9A96A6] transition",
                        open && "rotate-180 text-[#FF1E42]"
                      )}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-white/[0.05] px-5 py-4 text-xs leading-relaxed text-[#B8B4C4]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-white">
              {t("Gửi Phiếu Hỗ Trợ", "Submit a Support Ticket")}
            </h2>
            <p className="mt-1.5 text-xs text-[#9A96A6]">
              {t(
                "Yêu cầu của bạn sẽ được lưu vào hệ thống và chuyển thẳng tới kênh Staff trên Discord.",
                "Your request is saved in our database and forwarded straight to our Discord staff."
              )}
            </p>

            {createdTicket ? (
              <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  {t("Đã Tạo Phiếu Hỗ Trợ:", "Ticket Created:")} {createdTicket}
                </h3>
                <p className="mt-1.5 text-xs text-[#E5E0EC]">
                  {t(
                    "Hãy lưu lại mã phiếu này. Bạn có thể theo dõi phản hồi trong Trang Tài Khoản hoặc mở Ticket trên Discord.",
                    "Save this ticket number to track replies in your Dashboard or Discord."
                  )}
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCreatedTicket(null)}
                    className="rounded-xl border border-white/10 bg-[#141118] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {t("Gửi Phiếu Khác", "Submit Another")}
                  </button>
                  <a
                    href={siteConfig.discordTicketUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-crimson-glow rounded-xl px-4 py-2 text-xs font-bold text-white"
                  >
                    {t("Mở Ticket Discord", "Open Discord Ticket")}
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#E5E0EC]">
                      {t("Địa chỉ Email *", "Email Address *")}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("ban@domain.com", "you@domain.com")}
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#E5E0EC]">
                      {t("Tên Discord", "Discord Username")}
                    </label>
                    <input
                      type="text"
                      value={discordUsername}
                      onChange={(e) => setDiscordUsername(e.target.value)}
                      placeholder="username"
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#E5E0EC]">
                      {t("Danh mục hỗ trợ", "Category")}
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                    >
                      <option value="Order & Payment Verification">
                        {t("Xác nhận đơn hàng & thanh toán", "Order & Payment Verification")}
                      </option>
                      <option value="FiveM Installation Help">
                        {t("Hỗ trợ cài đặt FiveM / Launcher", "FiveM / Launcher Setup")}
                      </option>
                      <option value="Minecraft Help">
                        {t("Hỗ trợ Minecraft Modpack / Server", "Minecraft Modpack / Server")}
                      </option>
                      <option value="Boosting Scheduling">
                        {t("Đặt lịch Dịch vụ Cày Thuê", "Boosting Scheduling")}
                      </option>
                      <option value="Discord Sync">
                        {t("Lỗi đồng bộ Role / Discord", "Discord Role / Account Sync")}
                      </option>
                      <option value="Other">
                        {t("Yêu cầu khác", "Other Inquiry")}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#E5E0EC]">
                      {t("Mức độ ưu tiên", "Priority")}
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as typeof priority)
                      }
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
                    >
                      <option value="LOW">{t("Thấp", "Low")}</option>
                      <option value="MEDIUM">{t("Trung bình", "Medium")}</option>
                      <option value="HIGH">{t("Cao", "High")}</option>
                      <option value="URGENT">{t("Khẩn cấp", "Urgent")}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#E5E0EC]">
                    {t("Tiêu đề *", "Subject *")}
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t(
                      "vd: Xác nhận thanh toán đơn AOBKM-20261230-XXXXXX",
                      "e.g. Payment check for AOBKM-20261230-XXXXXX"
                    )}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#E5E0EC]">
                    {t("Nội dung chi tiết *", "Message *")}
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t(
                      "Ghi rõ Mã Đơn Hàng, lỗi gặp phải hoặc yêu cầu của bạn (không gửi mật khẩu)...",
                      "Include Order ID, error details, or questions (never include passwords)..."
                    )}
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#060609] p-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-crimson-glow inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {t("Gửi Phiếu Hỗ Trợ", "Submit Ticket")}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
