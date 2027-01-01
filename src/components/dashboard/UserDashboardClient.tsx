"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import {
  CheckCircle2,
  Clock,
  Download,
  Heart,
  Loader2,
  LogOut,
  MessageSquare,
  Package,
  Save,
  Settings,
  Shield,
  Ticket,
  User,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { formatDateLocalized } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ProductDTO } from "@/types/marketplace";

interface DashboardOrder {
  id: string;
  orderNumber: string;
  status: string;
  deliveryStatus: string;
  paymentMethod: string;
  totalCents: number;
  createdAt: string;
  payment: { status: string; transferReference: string | null } | null;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
  }>;
}

interface DashboardDownload {
  id: string;
  downloadCount: number;
  maxDownloads: number;
  lastDownloadedAt: string | null;
  product: {
    id: string;
    name: string;
    slug: string;
    version: string;
    fileSizeLabel: string | null;
    thumbnailUrl: string;
  };
  order: {
    orderNumber: string;
    payment: { status: string } | null;
  };
}

interface DashboardTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  adminReply: string | null;
  createdAt: string;
}

interface UserDashboardClientProps {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
    role: string;
    discordId: string | null;
    discordUsername: string | null;
    discordAvatar: string | null;
    createdAt: string;
  } | null;
  orders: DashboardOrder[];
  downloads: DashboardDownload[];
  tickets: DashboardTicket[];
  allProducts: ProductDTO[];
  initialTab?: string;
}

const TABS = [
  { id: "overview", label: "Tổng Quan", icon: User },
  { id: "orders", label: "Đơn Hàng", icon: Package },
  { id: "downloads", label: "Tải Xuống", icon: Download },
  { id: "wishlist", label: "Yêu Thích", icon: Heart },
  { id: "discord", label: "Discord", icon: MessageSquare },
  { id: "tickets", label: "Ticket Hỗ Trợ", icon: Ticket },
  { id: "settings", label: "Cài Đặt", icon: Settings },
] as const;

function translateStatus(status: string): string {
  switch (status) {
    case "PAID":
      return "Đã thanh toán";
    case "COMPLETED":
      return "Hoàn tất";
    case "PENDING":
      return "Chờ xác nhận";
    case "PROCESSING":
      return "Đang xử lý";
    case "CANCELLED":
      return "Đã hủy";
    case "REFUNDED":
      return "Đã hoàn tiền";
    case "FAILED":
      return "Thất bại";
    case "OPEN":
      return "Đang mở";
    case "IN_PROGRESS":
      return "Đang xử lý";
    case "RESOLVED":
      return "Đã giải quyết";
    case "CLOSED":
      return "Đã đóng";
    default:
      return status;
  }
}

function translatePaymentMethod(method: string): string {
  switch (method) {
    case "MANUAL_BANK_TRANSFER":
      return "Chuyển khoản ngân hàng";
    case "DISCORD_TICKET":
      return "Ticket Discord";
    case "PAYMENT_GATEWAY":
      return "Cổng thanh toán tự động";
    case "FREE":
      return "Miễn phí";
    default:
      return method.replaceAll("_", " ");
  }
}

export function UserDashboardClient({
  user,
  orders,
  downloads,
  tickets,
  allProducts,
  initialTab = "overview",
}: UserDashboardClientProps) {
  const { wishlistIds, siteConfig, notify, locale, formatMoney, t } =
    useStore();
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : "overview"
  );

  // Biểu mẫu cài đặt hồ sơ
  const [displayName, setDisplayName] = useState(user?.name || "");
  const [discordHandle, setDiscordHandle] = useState(
    user?.discordUsername || ""
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  const wishlistedProducts = useMemo(
    () => allProducts.filter((p) => wishlistIds.includes(p.id)),
    [allProducts, wishlistIds]
  );

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: displayName,
          discordUsername: discordHandle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg(data.error || "Không thể cập nhật thông tin tài khoản.");
      } else {
        setProfileMsg("Đã lưu thông tin tài khoản thành công.");
        notify("Đã lưu hồ sơ tài khoản");
      }
    } catch {
      setProfileMsg("Lỗi kết nối mạng khi lưu thông tin.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleDownload(downloadId: string) {
    setDownloadingId(downloadId);
    setDownloadFeedback(null);
    try {
      const res = await fetch(`/api/downloads/${downloadId}`);
      const data = await res.json();
      if (!res.ok) {
        setDownloadFeedback(data.error || "Không thể tải tệp lúc này.");
      } else if (data.downloadUrl) {
        const opened = window.open(
          data.downloadUrl,
          "_blank",
          "noopener,noreferrer"
        );
        if (!opened) {
          window.location.href = data.downloadUrl;
        }
        notify("Đang mở liên kết tải xuống!");
      }
    } catch {
      setDownloadFeedback("Lỗi kết nối mạng khi yêu cầu liên kết tải xuống.");
    } finally {
      setDownloadingId(null);
    }
  }

  // Giao diện dành cho khách chưa đăng nhập — vẫn xem được danh sách yêu thích lưu cục bộ
  if (!user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-8 text-center">
          <User className="mx-auto h-10 w-10 text-[#E11D48]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Đăng Nhập Để Truy Cập Trang Tài Khoản
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#9295A5]">
            Theo dõi lịch sử đơn hàng, tải xuống tài nguyên FiveM &amp;
            Minecraft bản quyền, liên kết Discord nhận Role Khách Hàng và quản
            lý Ticket hỗ trợ.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/auth/signin?callbackUrl=/dashboard"
              className="btn-crimson-glow rounded-xl px-6 py-3 text-sm font-semibold text-white"
            >
              Đăng Nhập
            </Link>
            <Link
              href="/auth/signup"
              className="rounded-xl border border-white/10 bg-[#141118] px-6 py-3 text-sm font-semibold text-white hover:border-[#E11D48]"
            >
              Đăng Ký Tài Khoản
            </Link>
          </div>
        </div>

        <section className="mt-12">
          <h2 className="font-display text-xl font-bold text-white">
            Sản Phẩm Yêu Thích Đã Lưu ({wishlistedProducts.length})
          </h2>
          {wishlistedProducts.length > 0 ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {wishlistedProducts.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-[#9295A5]">
              Bạn chưa lưu sản phẩm yêu thích nào. Nhấn biểu tượng trái tim trên
              thẻ sản phẩm để lưu lại tại đây.
            </p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Tiêu đề người dùng */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-6">
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-[#141118] ring-1 ring-[#E11D48]/40">
            {user.discordAvatar || user.image ? (
              <Image
                src={user.discordAvatar || user.image!}
                alt={user.name || "Ảnh đại diện"}
                fill
                sizes="56px"
                className="object-cover"
              />
            ) : (
              <User className="h-6 w-6 text-[#FDA4AF]" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-white">
                {user.name || "Thành Viên Studio"}
              </h1>
              <span className="rounded-md bg-[#E11D48]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#FDA4AF]">
                {user.role}
              </span>
            </div>
            <p className="text-xs text-[#9295A5]">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "ADMIN" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D48]/15 px-3.5 py-2 text-xs font-semibold text-[#FDA4AF] ring-1 ring-[#E11D48]/40 hover:bg-[#E11D48] hover:text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              Bảng Quản Trị
            </Link>
          )}
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141118] px-3.5 py-2 text-xs font-semibold text-[#9295A5] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng Xuất
          </button>
        </div>
      </div>

      {/* Thanh Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
        {TABS.map((tab) => {
          const enLabel: Record<string, string> = {
            overview: "Overview",
            orders: "Orders",
            downloads: "Downloads",
            wishlist: "Wishlist",
            discord: "Discord",
            tickets: "Tickets",
            settings: "Settings",
          };
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition",
                activeTab === tab.id
                  ? "bg-[#E11D48] text-white"
                  : "bg-[#0E0C12] text-[#9295A5] hover:text-white"
              )}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {t(tab.label, enLabel[tab.id] || tab.label)}
            </button>
          );
        })}
      </div>

      {/* Nội dung từng Tab */}
      <div className="mt-6">
        {activeTab === "overview" && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Tổng Đơn Hàng", value: orders.length },
              { label: "Tệp Đã Mở Khóa", value: downloads.length },
              { label: "Sản Phẩm Yêu Thích", value: wishlistedProducts.length },
              {
                label: "Liên Kết Discord",
                value: user.discordId
                  ? "Đã liên kết"
                  : user.discordUsername
                    ? "Đã nhập tên"
                    : "Chưa liên kết",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
              >
                <p className="text-xs text-[#9295A5]">{stat.label}</p>
                <p className="mt-2 font-display text-2xl font-bold text-white">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {activeTab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center">
                <p className="text-sm text-[#9295A5]">
                  Bạn chưa có đơn hàng nào.
                </p>
                <Link
                  href="/store"
                  className="mt-4 inline-flex rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white"
                >
                  Khám Phá Gian Hàng
                </Link>
              </div>
            ) : (
              orders.map((order) => {
                const paid =
                  order.payment?.status === "PAID" || order.totalCents === 0;
                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <Link
                          href={`/orders/${order.orderNumber}`}
                          className="font-display text-base font-bold text-white hover:text-[#FDA4AF]"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="text-xs text-[#9295A5]">
                          {formatDateLocalized(order.createdAt, locale)} •{" "}
                          {translatePaymentMethod(order.paymentMethod)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                            paid
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-amber-500/15 text-amber-300"
                          )}
                        >
                          {paid ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {translateStatus(order.payment?.status || order.status)}
                        </span>
                        <span className="font-display text-base font-bold text-white">
                          {formatMoney(order.totalCents, { exact: true })}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3 text-xs text-[#B4B7C7]">
                      {order.items.map((item) => (
                        <span
                          key={item.id}
                          className="rounded-lg bg-[#141118] px-2.5 py-1"
                        >
                          {item.productName} × {item.quantity}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === "downloads" && (
          <div className="space-y-4">
            {downloadFeedback && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                {downloadFeedback}
              </div>
            )}
            {downloads.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center text-sm text-[#9295A5]">
                Chưa có tệp tải xuống nào được mở khóa. Tệp sẽ tự động hiển thị
                tại đây ngay sau khi đơn hàng được xác nhận thanh toán.
              </div>
            ) : (
              downloads.map((dl) => (
                <div
                  key={dl.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
                >
                  <div>
                    <Link
                      href={`/product/${dl.product.slug}`}
                      className="font-display text-base font-bold text-white hover:text-[#FDA4AF]"
                    >
                      {dl.product.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#9295A5]">
                      Phiên bản v{dl.product.version} • Mã đơn{" "}
                      {dl.order.orderNumber} • Đã tải: {dl.downloadCount}/
                      {dl.maxDownloads}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingId === dl.id}
                    onClick={() => handleDownload(dl.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#E11D48] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#BE123C] disabled:opacity-60"
                  >
                    {downloadingId === dl.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Tải Xuống Bảo Mật
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "wishlist" && (
          <div>
            {wishlistedProducts.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center text-sm text-[#9295A5]">
                Danh sách yêu thích của bạn đang trống.
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {wishlistedProducts.map((p, i) => (
                  <ProductCard key={p.id} product={p} index={i} />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "discord" && (
          <div className="max-w-2xl rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Liên Kết Tài Khoản Discord
            </h2>
            <p className="mt-1.5 text-xs text-[#9295A5]">
              Liên kết hồ sơ Discord để hệ thống tự động cấp Role Khách Hàng VIP
              khi hoàn tất đơn hàng và đồng bộ hỗ trợ Ticket nhanh chóng.
            </p>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#060609] p-4 text-sm">
              {user.discordId ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-emerald-400">
                      Đã liên kết qua Discord OAuth2
                    </p>
                    <p className="mt-1 text-xs text-[#D6D8E4]">
                      Tài khoản: <strong>{user.discordUsername}</strong> • ID:{" "}
                      <code>{user.discordId}</code>
                    </p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#D6D8E4]">
                    Tên Discord đã lưu:{" "}
                    <strong>{user.discordUsername || "Chưa cập nhật"}</strong>
                  </p>
                  <button
                    type="button"
                    disabled={
                      !siteConfig.discordOAuthConfigured ||
                      !siteConfig.databaseConnected
                    }
                    onClick={() =>
                      signIn("discord", { callbackUrl: "/dashboard?tab=discord" })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Liên Kết Discord OAuth2
                  </button>
                  {(!siteConfig.discordOAuthConfigured ||
                    !siteConfig.databaseConnected) && (
                    <p className="text-[11px] text-[#9295A5]">
                      Tính năng liên kết Discord OAuth2 yêu cầu kết nối đầy đủ
                      PostgreSQL và biến môi trường Discord OAuth trên máy chủ.
                      Bạn vẫn có thể nhập thủ công Tên Discord trong mục Cài Đặt.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "tickets" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Link
                href="/support"
                className="rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
              >
                Tạo Ticket Hỗ Trợ Mới
              </Link>
            </div>
            {tickets.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center text-sm text-[#9295A5]">
                Bạn chưa gửi Ticket hỗ trợ nào.
              </div>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-[#FDA4AF]">
                        {t.ticketNumber}
                      </span>
                      <h3 className="font-display text-base font-bold text-white">
                        {t.subject}
                      </h3>
                    </div>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                      {translateStatus(t.status)}
                    </span>
                  </div>
                  {t.adminReply && (
                    <div className="mt-3 rounded-xl border border-[#E11D48]/30 bg-[#E11D48]/10 p-3 text-xs text-[#E5E7EB]">
                      <strong className="text-[#FDA4AF]">
                        Phản hồi từ Staff:
                      </strong>{" "}
                      {t.adminReply}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl space-y-4 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-6"
          >
            <h2 className="font-display text-lg font-bold text-white">
              Cài Đặt Tài Khoản
            </h2>
            <div>
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Tên Hiển Thị
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Tên Tài Khoản Discord
              </label>
              <input
                type="text"
                value={discordHandle}
                onChange={(e) => setDiscordHandle(e.target.value)}
                placeholder="VD: angel_player"
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
              />
            </div>
            {profileMsg && (
              <p className="text-xs text-[#FDA4AF]">{profileMsg}</p>
            )}
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E11D48] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#BE123C] disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Lưu Thay Đổi
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
