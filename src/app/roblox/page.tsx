import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  Clock,
  Lock,
  MessageSquare,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  getCategories,
  getFeaturedReviews,
  getProducts,
  getPublicSiteConfig,
} from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dịch Vụ Cày Thuê | Safe Co-Op Boosting",
  description:
    "Dịch vụ cày cấp, vượt ải, săn đồ co-op trực tiếp an toàn tuyệt đối tại ANGELOFBKM STUDIO — không bao giờ yêu cầu mật khẩu hay cookie.",
};

export default async function RobloxPage() {
  const [products, categories, reviews, siteConfig, prefs] = await Promise.all([
    getProducts({ marketplace: "ROBLOX", sort: "popular" }),
    getCategories("ROBLOX"),
    getFeaturedReviews(6),
    getPublicSiteConfig(),
    getServerPreferences(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  const robloxReviews = reviews.filter(
    (r) =>
      r.productId.includes("roblox") ||
      (r.productName || "").toLowerCase().includes("roblox") ||
      (r.productName || "").toLowerCase().includes("raid")
  );
  const displayReviews =
    robloxReviews.length > 0 ? robloxReviews : reviews.slice(0, 3);

  return (
    <div className="pb-16">
      <MarketplaceExplorer
        badgeText={t("Dịch Vụ Cày Thuê", "Boosting Services")}
        title={t("Dịch Vụ Cày Thuê & Hỗ Trợ Co-Op", "Safe Co-Op Boosting Services")}
        subtitle={t(
          "Cày cấp, hoàn thành nhiệm vụ, kéo ải và săn trang bị nhanh chóng — hoàn toàn minh bạch, hỗ trợ trực tiếp trong server riêng.",
          "Fast leveling, quest carries, raid clears & gear farming — 100% transparent live co-op in private VIP servers."
        )}
        products={products}
        categories={categories}
        frameworkOptions={[
          "Co-Op Private Server",
          "Co-Op Squad Carry",
          "1-on-1 Coaching + Co-Op",
        ]}
        frameworkLabel={t("Hình thức thực hiện", "Delivery Mode")}
        accentNote={
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {t(
                    "Cam Kết Không Mật Khẩu — Không Cookie",
                    "Zero-Password & Zero-Cookie Guarantee"
                  )}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#E5E0EC]">
                  {t(
                    "ANGELOFBKM STUDIO không bao giờ yêu cầu mật khẩu, mã 2FA hay cookie tài khoản. Toàn bộ dịch vụ thực hiện trực tiếp qua server riêng co-op để bạn luôn làm chủ tài khoản 100%.",
                    "ANGELOFBKM STUDIO never asks for passwords, 2FA codes, or account cookies. Every session runs live via private VIP co-op servers."
                  )}
                </p>
              </div>
            </div>
            <a
              href={siteConfig.discordTicketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t("Đặt Lịch Qua Discord", "Book via Discord")}
            </a>
          </div>
        }
      />

      <section className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Lock,
              title: t("Không Cần Giao Tài Khoản", "Keep Full Account Control"),
              desc: t(
                "Chỉ cần tên nhân vật & Discord để đội ngũ mời bạn vào server riêng VIP hỗ trợ trực tiếp.",
                "Just share your public username & Discord handle to join our VIP private server."
              ),
            },
            {
              icon: Clock,
              title: t("Tiến Độ Rõ Ràng", "Clear Turnaround"),
              desc: t(
                "Thời gian hoàn thành minh bạch từ 30 phút – 24 giờ, cập nhật liên tục trong Ticket.",
                "Transparent ETA from 30 minutes to 24 hours with live progress updates in Discord."
              ),
            },
            {
              icon: MessageSquare,
              title: t("Phối Hợp Trực Tiếp 24/7", "24/7 Live Coordination"),
              desc: t(
                "Trao đổi giờ chơi, mục tiêu cày & báo giá gói riêng ngay trên Discord ANGELOFBKM STUDIO.",
                "Coordinate session timing and custom carry packages anytime in our Discord."
              ),
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
            >
              <item.icon className="h-5 w-5 text-[#FF1E42]" />
              <h3 className="mt-3 font-display text-base font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9A96A6]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
                {t("Phản Hồi Khách Hàng", "Customer Feedback")}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {t("Đánh Giá Dịch Vụ Gần Đây", "Recent Service Reviews")}
              </h2>
            </div>
            <Link
              href="/services"
              className="text-xs font-semibold text-[#FDA4AF] hover:text-white"
            >
              {t("Cần đặt gói riêng? →", "Need a custom package? →")}
            </Link>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {displayReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-white/[0.07] bg-[#141118] p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-white/15"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                    <BadgeCheck className="h-3 w-3" />
                    {t("Đã xác thực", "Verified")}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#E5E0EC]">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <p className="mt-3 text-[11px] font-semibold text-[#9A96A6]">
                  — {rev.authorName}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
