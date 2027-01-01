"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FolderTree,
  Globe,
  Loader2,
  Megaphone,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Save,
  Send,
  Shield,
  ShoppingBag,
  Star,
  Tag,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";
import {
  USD_TO_VND_RATE,
  formatDateLocalized,
  formatMoney as formatMoneyStatic,
} from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useStore } from "@/components/providers/StoreProvider";

type AdminTab =
  | "overview"
  | "products"
  | "categories"
  | "orders"
  | "transactions"
  | "users"
  | "reviews"
  | "discounts"
  | "tickets"
  | "discord"
  | "config";

const ADMIN_TABS: Array<{
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Tổng Quan", icon: BarChart3 },
  { id: "products", label: "Sản Phẩm", icon: Package },
  { id: "categories", label: "Danh Mục", icon: FolderTree },
  { id: "orders", label: "Đơn Hàng", icon: ShoppingBag },
  { id: "transactions", label: "Giao Dịch", icon: CreditCard },
  { id: "users", label: "Thành Viên", icon: Users },
  { id: "reviews", label: "Đánh Giá", icon: Star },
  { id: "discounts", label: "Mã Giảm Giá", icon: Tag },
  { id: "tickets", label: "Hỗ Trợ", icon: Ticket },
  { id: "discord", label: "Discord", icon: MessageSquare },
  { id: "config", label: "Cấu Hình Web", icon: Globe },
];

async function safeJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return { error: `Lỗi máy chủ (HTTP ${res.status})` };
  }
}

function parseInputToCents(raw: string, unit: "VND" | "USD"): number {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, "");
  if (!cleaned) return 0;

  if (unit === "VND") {
    // Support shorthand like 500k, 1.5m, 500.000, 500,000, 500000
    const kMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)k$/);
    if (kMatch) {
      const vnd = Number(kMatch[1].replace(",", ".")) * 1000;
      return Math.max(0, Math.round((vnd / USD_TO_VND_RATE) * 100));
    }
    const mMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)(?:m|tr)$/);
    if (mMatch) {
      const vnd = Number(mMatch[1].replace(",", ".")) * 1_000_000;
      return Math.max(0, Math.round((vnd / USD_TO_VND_RATE) * 100));
    }
    const digitsOnly = cleaned.replace(/[.,₫đvnd]/g, "");
    const vnd = Number(digitsOnly);
    if (!Number.isFinite(vnd) || vnd < 0) return 0;
    return Math.round((vnd / USD_TO_VND_RATE) * 100);
  }

  const usd = Number(cleaned.replace(/[$,]/g, ""));
  if (!Number.isFinite(usd) || usd < 0) return 0;
  return Math.round(usd * 100);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function AdminDashboardClient({ adminEmail }: { adminEmail: string }) {
  const { notify, formatMoney, locale } = useStore();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [siteCfg, setSiteCfg] = useState<any>(null);
  const [integrations, setIntegrations] = useState<any>(null);

  // Biểu mẫu tạo sản phẩm mới
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: "",
    shortDescription: "",
    description: "",
    marketplace: "FIVEM",
    categoryId: "",
    priceUnit: "VND" as "VND" | "USD",
    priceInput: "500000",
    compareAtInput: "",
    isFree: false,
    thumbnailUrl: "/images/prod-fivem-mdt.jpg",
    youtubeUrl: "",
    extraGalleryUrls: "",
    discordRoomKey: "auto",
    publishToDiscord: true,
    frameworks: "QBCore, QBOX, ESX",
    tags: "fivem, script",
    fileKey: "",
    version: "1.0.0",
  });

  // Biểu mẫu tạo danh mục
  const [newCat, setNewCat] = useState({
    name: "",
    marketplace: "FIVEM",
    description: "",
  });

  // Biểu mẫu tạo mã giảm giá
  const [newDisc, setNewDisc] = useState({
    code: "",
    description: "",
    type: "PERCENTAGE" as "PERCENTAGE" | "FIXED_CENTS",
    value: "15",
    minOrderDollars: "0",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, pr, ca, or, us, rv, di, ti, cf] = await Promise.all([
        fetch("/api/admin/overview").then(safeJson),
        fetch("/api/admin/products").then(safeJson),
        fetch("/api/admin/categories").then(safeJson),
        fetch("/api/admin/orders").then(safeJson),
        fetch("/api/admin/users").then(safeJson),
        fetch("/api/admin/reviews").then(safeJson),
        fetch("/api/admin/discounts").then(safeJson),
        fetch("/api/admin/tickets").then(safeJson),
        fetch("/api/admin/config").then(safeJson),
      ]);

      if (ov.error) {
        setError(ov.error);
      } else {
        setOverview(ov);
        setProducts(pr.products || []);
        setCategories(ca.categories || []);
        setOrders(or.orders || []);
        setUsers(us.users || []);
        setReviews(rv.reviews || []);
        setDiscounts(di.discounts || []);
        setTickets(ti.tickets || []);
        setSiteCfg(cf.config || null);
        setIntegrations(cf.integrations || null);
        if (ca.categories?.length) {
          setNewProd((prev) =>
            prev.categoryId ? prev : { ...prev, categoryId: ca.categories[0].id }
          );
        }
      }
    } catch {
      setError("Không thể tải dữ liệu quản trị từ máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const computedPriceCents = newProd.isFree
      ? 0
      : parseInputToCents(newProd.priceInput, newProd.priceUnit);
    const computedCompareCents = newProd.compareAtInput.trim()
      ? parseInputToCents(newProd.compareAtInput, newProd.priceUnit)
      : null;

    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProd.name,
          shortDescription:
            newProd.shortDescription.trim() || newProd.name.trim(),
          description:
            newProd.description.trim() ||
            newProd.shortDescription.trim() ||
            newProd.name.trim(),
          marketplace: newProd.marketplace,
          categoryId: newProd.categoryId || categories[0]?.id || "",
          priceCents: computedPriceCents,
          compareAtCents:
            computedCompareCents && computedCompareCents > computedPriceCents
              ? computedCompareCents
              : null,
          isFree: newProd.isFree,
          thumbnailUrl: newProd.thumbnailUrl || "/branding/hero-banner.webp",
          galleryUrls: Array.from(
            new Set(
              [
                newProd.youtubeUrl.trim(),
                newProd.thumbnailUrl.trim() || "/branding/hero-banner.webp",
                ...newProd.extraGalleryUrls
                  .split(/[\n,]/)
                  .map((s) => s.trim())
                  .filter(Boolean),
              ].filter(Boolean)
            )
          ),
          frameworks: newProd.frameworks
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          tags: newProd.tags
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          fileKey: newProd.fileKey || null,
          version: newProd.version || "1.0.0",
          status: "PUBLISHED",
          publishToDiscord: newProd.publishToDiscord,
          discordRoomKey: newProd.discordRoomKey,
        }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể tạo sản phẩm", "info");
        return;
      }
      if (data.discordPublish?.ok) {
        notify(
          `Đã tạo sản phẩm & đăng lên phòng Discord ${data.discordPublish.roomName || ""}!`
        );
      } else if (newProd.publishToDiscord && data.discordPublish?.error) {
        notify(
          `Đã tạo trên Web (lỗi đăng Discord: ${data.discordPublish.error})`,
          "info"
        );
      } else {
        notify("Đã tạo & đăng sản phẩm thành công");
      }
      setShowNewProduct(false);
      setNewProd((p) => ({
        ...p,
        name: "",
        shortDescription: "",
        description: "",
        youtubeUrl: "",
        extraGalleryUrls: "",
      }));
      loadAll();
    } catch {
      notify("Lỗi mạng khi tạo sản phẩm", "info");
    }
  }

  async function toggleProductStatus(id: string, currentStatus: string) {
    const next = currentStatus === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể đổi trạng thái", "info");
        return;
      }
      notify(
        next === "PUBLISHED"
          ? "Đã hiển thị sản phẩm công khai"
          : "Đã ẩn sản phẩm về bản nháp"
      );
      loadAll();
    } catch {
      notify("Lỗi mạng khi cập nhật sản phẩm", "info");
    }
  }

  async function deleteProduct(id: string) {
    if (busyId === id) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể xóa sản phẩm", "info");
        return;
      }
      setProducts((prev) => prev.filter((p) => p.id !== id));
      notify(data.archived ? "Đã lưu trữ sản phẩm có đơn hàng" : "Đã xóa sản phẩm");
      loadAll();
    } catch {
      notify("Lỗi mạng khi xóa sản phẩm", "info");
    } finally {
      setBusyId(null);
    }
  }

  async function updateProductDownloadLink(product: any) {
    const nextUrl = window.prompt(
      `Nhập Link Tải Xuống trực tiếp cho "${product.name}" (Google Drive / MediaFire / MEGA / GitHub / URL https://...)\nĐể trống nếu muốn xóa link tải:`,
      product.fileKey || ""
    );
    if (nextUrl === null) return;
    const trimmed = nextUrl.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      notify("Link tải xuống cần bắt đầu bằng http:// hoặc https://", "info");
      return;
    }
    setBusyId(`link-${product.id}`);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileKey: trimmed || null }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể cập nhật link tải", "info");
        return;
      }
      notify(
        trimmed
          ? "Đã lưu Link Tải Xuống — bấm 'Đăng lại' để cập nhật nút Tải trên Discord!"
          : "Đã gỡ Link Tải Xuống"
      );
      loadAll();
    } catch {
      notify("Lỗi mạng khi cập nhật link tải", "info");
    } finally {
      setBusyId(null);
    }
  }

  async function publishExistingToDiscord(productId: string) {
    setBusyId(`discord-${productId}`);
    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(productId)}/publish-discord`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordRoomKey: "auto" }),
        }
      );
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể đăng lên Discord", "info");
        return;
      }
      notify(`Đã đăng bài lên phòng Discord ${data.roomName || ""}!`);
      loadAll();
    } catch {
      notify("Lỗi mạng khi đăng lên Discord", "info");
    } finally {
      setBusyId(null);
    }
  }

  async function syncFromDiscordRooms() {
    setBusyId("sync-discord");
    try {
      const res = await fetch("/api/admin/products/sync-discord", {
        method: "POST",
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể đồng bộ từ Discord", "info");
        return;
      }
      if (data.importedCount > 0) {
        notify(
          `Đã nhập ${data.importedCount} sản phẩm từ Discord về Website!`
        );
        loadAll();
      } else {
        notify(
          data.message ||
            `Đã quét ${data.totalScanned ?? 0} bài — không có sản phẩm mới cần nhập.`,
          "info"
        );
      }
    } catch {
      notify("Lỗi mạng khi đồng bộ từ Discord", "info");
    } finally {
      setBusyId(null);
    }
  }

  async function clearAllDemoProducts() {
    if (!window.confirm("Xóa toàn bộ sản phẩm mẫu ban đầu khỏi cơ sở dữ liệu?")) {
      return;
    }
    setBusyId("clear-demo-products");
    try {
      const res = await fetch("/api/admin/products?scope=demo", {
        method: "DELETE",
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể xóa sản phẩm mẫu", "info");
        return;
      }
      notify(`Đã xóa sạch ${data.deletedCount ?? 0} sản phẩm mẫu`);
      loadAll();
    } catch {
      notify("Lỗi mạng khi xóa sản phẩm mẫu", "info");
    } finally {
      setBusyId(null);
    }
  }

  async function clearAllDemoCategories() {
    if (!window.confirm("Xóa toàn bộ danh mục mẫu đang trống?")) {
      return;
    }
    setBusyId("clear-demo-categories");
    try {
      const res = await fetch("/api/admin/categories?scope=demo", {
        method: "DELETE",
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể xóa danh mục mẫu", "info");
        return;
      }
      notify(`Đã xóa ${data.deletedCount ?? 0} danh mục mẫu trống`);
      loadAll();
    } catch {
      notify("Lỗi mạng khi xóa danh mục mẫu", "info");
    } finally {
      setBusyId(null);
    }
  }

  async function verifyOrderPayment(orderId: string) {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "PAID", status: "COMPLETED" }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể xác nhận thanh toán", "info");
        return;
      }
      notify("Đã xác nhận thanh toán — đã mở tải xuống & báo Discord");
      loadAll();
    } catch {
      notify("Lỗi mạng khi xác nhận đơn hàng", "info");
    }
  }

  async function markOrderDelivered(orderId: string) {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryStatus: "DELIVERED" }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể đánh dấu đã bàn giao", "info");
        return;
      }
      notify("Đã đánh dấu hoàn tất bàn giao");
      loadAll();
    } catch {
      notify("Lỗi mạng khi cập nhật bàn giao", "info");
    }
  }

  async function updateUser(
    userId: string,
    payload: { role?: string; suspended?: boolean }
  ) {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...payload }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Cập nhật thành viên thất bại", "info");
        return;
      }
      notify("Đã cập nhật tài khoản thành viên");
      loadAll();
    } catch {
      notify("Lỗi mạng khi cập nhật thành viên", "info");
    }
  }

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCat),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể tạo danh mục", "info");
        return;
      }
      notify("Đã tạo danh mục mới");
      setNewCat({ name: "", marketplace: "FIVEM", description: "" });
      loadAll();
    } catch {
      notify("Lỗi mạng khi tạo danh mục", "info");
    }
  }

  async function deleteCategory(id: string) {
    try {
      const res = await fetch(`/api/admin/categories?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể xóa danh mục", "info");
        return;
      }
      notify("Đã xóa danh mục");
      loadAll();
    } catch {
      notify("Lỗi mạng khi xóa danh mục", "info");
    }
  }

  async function createDiscount(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newDisc.code,
          description: newDisc.description,
          type: newDisc.type,
          value:
            newDisc.type === "PERCENTAGE"
              ? Number(newDisc.value)
              : Math.round(Number(newDisc.value) * 100),
          minOrderCents: Math.round(Number(newDisc.minOrderDollars || 0) * 100),
          active: true,
        }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể tạo mã giảm giá", "info");
        return;
      }
      notify("Đã tạo mã giảm giá mới");
      setNewDisc({
        code: "",
        description: "",
        type: "PERCENTAGE",
        value: "15",
        minOrderDollars: "0",
      });
      loadAll();
    } catch {
      notify("Lỗi mạng khi tạo mã giảm giá", "info");
    }
  }

  async function deleteDiscount(id: string) {
    try {
      const res = await fetch(`/api/admin/discounts?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể xóa mã giảm giá", "info");
        return;
      }
      notify("Đã xóa mã giảm giá");
      loadAll();
    } catch {
      notify("Lỗi mạng khi xóa mã giảm giá", "info");
    }
  }

  async function sendTicketReply(ticketId: string) {
    const replyText = (ticketReplies[ticketId] || "").trim();
    if (!replyText) return;
    try {
      const res = await fetch("/api/admin/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ticketId,
          adminReply: replyText,
          status: "IN_PROGRESS",
        }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể gửi phản hồi", "info");
        return;
      }
      notify("Đã lưu phản hồi Ticket");
      setTicketReplies((prev) => ({ ...prev, [ticketId]: "" }));
      loadAll();
    } catch {
      notify("Lỗi mạng khi phản hồi Ticket", "info");
    }
  }

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!siteCfg) return;
    try {
      const res = await fetch("/api/admin/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteName: siteCfg.siteName,
          slogan: siteCfg.slogan,
          announcementText: siteCfg.announcementText || "",
          announcementActive: Boolean(siteCfg.announcementActive),
          discordInviteUrl: siteCfg.discordInviteUrl,
          discordTicketUrl: siteCfg.discordTicketUrl,
          discordWebhookEnabled: Boolean(siteCfg.discordWebhookEnabled),
          notifyNewOrder: Boolean(siteCfg.notifyNewOrder),
          notifyPaymentVerified: Boolean(siteCfg.notifyPaymentVerified),
          notifySupportTicket: Boolean(siteCfg.notifySupportTicket),
          notifyDelivery: Boolean(siteCfg.notifyDelivery),
          manualBankName: siteCfg.manualBankName || "",
          manualBankAccountName: siteCfg.manualBankAccountName || "",
          manualBankAccountNumber: siteCfg.manualBankAccountNumber || "",
          manualBankInstructions: siteCfg.manualBankInstructions || "",
        }),
      });
      const data = await safeJson(res);
      if (!res.ok) {
        notify(data.error || "Không thể lưu cấu hình", "info");
        return;
      }
      notify("Đã lưu cấu hình Website thành công");
      loadAll();
    } catch {
      notify("Lỗi mạng khi lưu cấu hình", "info");
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Đầu trang Quản trị */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E11D48]/30 bg-[#0E0C12] p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E11D48]/20 text-[#FDA4AF] ring-1 ring-[#E11D48]/40">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-chrome font-display text-2xl font-bold">
              Bảng Điều Khiển Quản Trị ANGELOFBKM
            </h1>
            <p className="text-xs text-[#9295A5]">
              Phiên Admin xác thực máy chủ: {adminEmail}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141118] px-4 py-2 text-xs font-semibold text-white hover:border-[#E11D48]"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Làm Mới Dữ Liệu
        </button>
      </div>

      {/* Thanh Tabs Quản trị */}
      <div className="mt-6 flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-4">
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
              tab === t.id
                ? "bg-[#E11D48] text-white"
                : "bg-[#0E0C12] text-[#9295A5] hover:text-white"
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-sm text-[#9295A5]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#E11D48]" />
          Đang tải dữ liệu quản trị thời gian thực...
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
          {error}
        </div>
      ) : (
        <div className="mt-6">
          {/* 1. TỔNG QUAN */}
          {tab === "overview" && overview && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {[
                  {
                    label: "Doanh Thu Đã Duyệt",
                    value: formatMoney(overview.stats.totalRevenueCents, { exact: true }),
                  },
                  { label: "Tổng Đơn Hàng", value: overview.stats.totalOrders },
                  {
                    label: "Đơn Chờ Duyệt",
                    value: overview.stats.pendingOrders,
                  },
                  { label: "Thành Viên", value: overview.stats.totalUsers },
                  {
                    label: "Sản Phẩm",
                    value: overview.stats.totalProducts,
                  },
                  { label: "Ticket Đang Mở", value: overview.stats.openTickets },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-4"
                  >
                    <p className="text-[11px] uppercase tracking-wider text-[#9295A5]">
                      {k.label}
                    </p>
                    <p className="mt-2 font-display text-2xl font-bold text-white">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5">
                  <h2 className="font-display text-base font-bold text-white">
                    Đơn Hàng Gần Đây
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {overview.recentOrders.length === 0 ? (
                      <p className="text-xs text-[#9295A5]">Chưa có đơn hàng nào.</p>
                    ) : (
                      overview.recentOrders.map((o: any) => (
                        <div
                          key={o.id}
                          className="flex items-center justify-between rounded-xl bg-[#141118] px-4 py-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-white">
                              {o.orderNumber}
                            </p>
                            <p className="text-[#9295A5]">
                              {o.customerName} • {o.customerEmail}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-white">
                              {formatMoney(o.totalCents, { exact: true })}
                            </p>
                            <p className="text-[11px] text-[#FDA4AF]">
                              {o.payment?.status || o.status}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5">
                  <h2 className="font-display text-base font-bold text-white">
                    Ticket Hỗ Trợ Gần Đây
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {overview.recentTickets.length === 0 ? (
                      <p className="text-xs text-[#9295A5]">Chưa có Ticket nào.</p>
                    ) : (
                      overview.recentTickets.map((t: any) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl bg-[#141118] px-4 py-3 text-xs"
                        >
                          <div className="min-w-0 pr-3">
                            <p className="truncate font-bold text-white">
                              {t.subject}
                            </p>
                            <p className="text-[#9295A5]">
                              {t.ticketNumber} • {t.email}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 font-semibold text-white">
                            {t.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. SẢN PHẨM */}
          {tab === "products" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white">
                  Quản Lý Sản Phẩm ({products.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === "sync-discord"}
                    onClick={syncFromDiscordRooms}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#5865F2]/45 bg-[#5865F2]/15 px-3.5 py-2 text-xs font-semibold text-[#C7D2FE] hover:bg-[#5865F2]/30 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {busyId === "sync-discord"
                      ? "Đang đồng bộ..."
                      : "Nhập Từ 7 Phòng Discord"}
                  </button>
                  {products.some((p) => String(p.id).startsWith("prod-")) && (
                    <button
                      type="button"
                      disabled={busyId === "clear-demo-products"}
                      onClick={clearAllDemoProducts}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa Toàn Bộ SP Mẫu
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNewProduct((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C]"
                  >
                    <Plus className="h-4 w-4" />
                    Thêm Sản Phẩm Mới
                  </button>
                </div>
              </div>

              {showNewProduct && (
                <form
                  onSubmit={handleCreateProduct}
                  className="grid gap-4 rounded-2xl border border-[#E11D48]/35 bg-[#0E0C12] p-6 sm:grid-cols-2"
                >
                  <input
                    required
                    placeholder="Tên sản phẩm"
                    value={newProd.name}
                    onChange={(e) =>
                      setNewProd({ ...newProd, name: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  />
                  <select
                    value={newProd.marketplace}
                    onChange={(e) =>
                      setNewProd({ ...newProd, marketplace: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  >
                    <option value="FIVEM">FiveM</option>
                    <option value="MINECRAFT">Minecraft</option>
                    <option value="ROBLOX">Dịch Vụ Cày Thuê</option>
                    <option value="DISCORD_STORE">Discord Store</option>
                    <option value="SERVICES">Dịch Vụ Thiết Kế</option>
                    <option value="DIGITAL">Sản Phẩm Số</option>
                  </select>
                  <select
                    value={newProd.categoryId}
                    onChange={(e) =>
                      setNewProd({ ...newProd, categoryId: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  >
                    {categories.length === 0 ? (
                      <option value="">
                        Tự động tạo danh mục theo mục gian hàng
                      </option>
                    ) : (
                      categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.marketplace} — {c.name}
                        </option>
                      ))
                    )}
                  </select>
                  <div className="space-y-1.5">
                    <div className="flex gap-2">
                      <select
                        aria-label="Đơn vị nhập giá"
                        value={newProd.priceUnit}
                        onChange={(e) =>
                          setNewProd({
                            ...newProd,
                            priceUnit: e.target.value as "VND" | "USD",
                            priceInput:
                              e.target.value === "VND" ? "500000" : "20",
                            compareAtInput: "",
                          })
                        }
                        className="h-10 w-24 shrink-0 rounded-xl border border-[#E11D48]/40 bg-[#060609] px-2.5 text-xs font-bold text-[#FDA4AF]"
                      >
                        <option value="VND">₫ VNĐ</option>
                        <option value="USD">$ USD</option>
                      </select>
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={newProd.isFree}
                        placeholder={
                          newProd.priceUnit === "VND"
                            ? "Giá bán VNĐ (VD: 500000 hoặc 500k)"
                            : "Giá bán USD (VD: 20)"
                        }
                        value={newProd.priceInput}
                        onChange={(e) =>
                          setNewProd({ ...newProd, priceInput: e.target.value })
                        }
                        className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white disabled:opacity-50"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        disabled={newProd.isFree}
                        placeholder={
                          newProd.priceUnit === "VND"
                            ? "Giá gốc VNĐ (tùy chọn)"
                            : "Giá gốc USD (tùy chọn)"
                        }
                        value={newProd.compareAtInput}
                        onChange={(e) =>
                          setNewProd({
                            ...newProd,
                            compareAtInput: e.target.value,
                          })
                        }
                        className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white disabled:opacity-50"
                      />
                    </div>
                    <p className="px-1 text-[11px] text-[#9A96A6]">
                      Hiển thị trên Web &amp; Discord:{" "}
                      <span className="font-semibold text-white">
                        {newProd.isFree
                          ? "MIỄN PHÍ"
                          : (() => {
                              const c = parseInputToCents(
                                newProd.priceInput,
                                newProd.priceUnit
                              );
                              return `${formatMoneyStatic(c, "VND", "vi")} (≈ ${formatMoneyStatic(c, "USD", "en")})`;
                            })()}
                      </span>
                    </p>
                  </div>
                  <input
                    required
                    placeholder="Mô tả ngắn sản phẩm"
                    value={newProd.shortDescription}
                    onChange={(e) =>
                      setNewProd({
                        ...newProd,
                        shortDescription: e.target.value,
                      })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white sm:col-span-2"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Mô tả chi tiết sản phẩm"
                    value={newProd.description}
                    onChange={(e) =>
                      setNewProd({ ...newProd, description: e.target.value })
                    }
                    className="rounded-xl border border-white/10 bg-[#060609] p-3 text-xs text-white sm:col-span-2"
                  />
                  <input
                    placeholder="URL ảnh đại diện (VD: /images/prod-fivem-mdt.jpg hoặc https://...)"
                    value={newProd.thumbnailUrl}
                    onChange={(e) =>
                      setNewProd({ ...newProd, thumbnailUrl: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  />
                  <input
                    placeholder="Link Video YouTube Demo (tùy chọn, VD: https://youtu.be/...)"
                    value={newProd.youtubeUrl}
                    onChange={(e) =>
                      setNewProd({ ...newProd, youtubeUrl: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  />
                  <input
                    placeholder="Ảnh phụ Gallery cách nhau dấu phẩy (tùy chọn)"
                    value={newProd.extraGalleryUrls}
                    onChange={(e) =>
                      setNewProd({
                        ...newProd,
                        extraGalleryUrls: e.target.value,
                      })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  />
                  <div className="space-y-1">
                    <input
                      placeholder={
                        newProd.isFree
                          ? "Link Tải Miễn Phí (https://drive.google.com/... / MEGA / MediaFire)"
                          : "Link tải / S3 File Key (VD: https://... hoặc fivem/pack.zip)"
                      }
                      value={newProd.fileKey}
                      onChange={(e) =>
                        setNewProd({ ...newProd, fileKey: e.target.value })
                      }
                      className={cn(
                        "h-10 w-full rounded-xl border bg-[#060609] px-3 text-xs text-white",
                        newProd.isFree
                          ? "border-emerald-500/60 ring-1 ring-emerald-500/25 placeholder:text-emerald-300/60"
                          : "border-white/10"
                      )}
                    />
                    {newProd.isFree && (
                      <p className="px-1 text-[11px] text-emerald-300/85">
                        Website &amp; bài Discord sẽ tự tạo nút ⬇️ Tải Xuống Miễn Phí dẫn qua link này và đếm lượt tải.
                      </p>
                    )}
                  </div>
                  <select
                    value={newProd.discordRoomKey}
                    onChange={(e) =>
                      setNewProd({ ...newProd, discordRoomKey: e.target.value })
                    }
                    className="h-10 rounded-xl border border-[#E11D48]/35 bg-[#060609] px-3 text-xs text-white"
                  >
                    <option value="auto">
                      Phòng Discord: Tự động chọn theo danh mục
                    </option>
                    <option value="launcher">📁 Phòng Discord: LAUNCHER</option>
                    <option value="script-other">
                      📁 Phòng Discord: SCRIPT-OTHER
                    </option>
                    <option value="maps-other">
                      📁 Phòng Discord: MAPS-OTHER
                    </option>
                    <option value="ui-launcher-other">
                      📁 Phòng Discord: UI-LAUNCHER-OTHER
                    </option>
                    <option value="minecraft-modpack">
                      📁 Phòng Discord: MINECRAFT-MODPACK
                    </option>
                    <option value="cay-thue">🎮 Phòng Discord: CÀY-THUÊ</option>
                    <option value="discord-bot">
                      📁 Phòng Discord: DISCORD-BOT
                    </option>
                  </select>
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-xs text-[#D6D8E4]">
                        <input
                          type="checkbox"
                          checked={newProd.isFree}
                          onChange={(e) =>
                            setNewProd({ ...newProd, isFree: e.target.checked })
                          }
                          className="accent-[#E11D48]"
                        />
                        Sản phẩm Miễn Phí ($0 / Liên hệ Discord)
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#FDA4AF]">
                        <input
                          type="checkbox"
                          checked={newProd.publishToDiscord}
                          onChange={(e) =>
                            setNewProd({
                              ...newProd,
                              publishToDiscord: e.target.checked,
                            })
                          }
                          className="accent-[#E11D48]"
                        />
                        Đăng đồng thời lên phòng Gian Hàng Discord
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="btn-crimson-glow rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      Lưu &amp; Đăng Lên Web + Discord
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#0E0C12]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.07] text-[#9295A5]">
                    <tr>
                      <th className="px-4 py-3">Sản Phẩm</th>
                      <th className="px-4 py-3">Danh Mục</th>
                      <th className="px-4 py-3">Giá</th>
                      <th className="px-4 py-3">Trạng Thái</th>
                      <th className="px-4 py-3 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-semibold text-white">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{p.name}</span>
                            {p.fileKey && /^https?:\/\//i.test(p.fileKey) && (
                              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                Link tải ✓
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-normal text-[#9295A5]">
                            /{p.slug} • v{p.version}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#B4B7C7]">
                          {p.category?.name}
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {formatMoney(p.priceCents, { isFree: p.isFree })}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-bold",
                              p.status === "PUBLISHED"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-amber-500/15 text-amber-300"
                            )}
                          >
                            {p.status === "PUBLISHED"
                              ? "ĐANG BÁN"
                              : p.status === "DRAFT"
                                ? "BẢN NHÁP"
                                : "LƯU TRỮ"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={busyId === `link-${p.id}`}
                              onClick={() => updateProductDownloadLink(p)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40"
                            >
                              <Download className="h-3 w-3" />
                              Link Tải
                            </button>
                            {p.discordPurchaseUrl && (
                              <a
                                href={p.discordPurchaseUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                              >
                                Discord
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={busyId === `discord-${p.id}`}
                              onClick={() => publishExistingToDiscord(p.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#5865F2]/40 bg-[#5865F2]/15 px-2.5 py-1 text-[11px] font-semibold text-[#C7D2FE] hover:bg-[#5865F2]/30 disabled:opacity-40"
                            >
                              <Megaphone className="h-3 w-3" />
                              {busyId === `discord-${p.id}`
                                ? "Đang đăng..."
                                : p.discordPurchaseUrl
                                  ? "Đăng lại"
                                  : "Đăng Discord"}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleProductStatus(p.id, p.status)}
                              className="rounded-lg border border-white/10 bg-[#141118] px-2.5 py-1 text-[11px] text-white hover:border-[#E11D48]"
                            >
                              {p.status === "PUBLISHED" ? "Ẩn" : "Đăng bán"}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => deleteProduct(p.id)}
                              aria-label="Xóa sản phẩm"
                              className="rounded-lg border border-red-500/25 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. DANH MỤC */}
          {tab === "categories" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={createCategory}
                className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5 lg:col-span-4"
              >
                <h2 className="font-display text-base font-bold text-white">
                  Thêm Danh Mục Mới
                </h2>
                <input
                  required
                  placeholder="Tên danh mục"
                  value={newCat.name}
                  onChange={(e) =>
                    setNewCat({ ...newCat, name: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                />
                <select
                  value={newCat.marketplace}
                  onChange={(e) =>
                    setNewCat({ ...newCat, marketplace: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                >
                  <option value="FIVEM">FiveM</option>
                  <option value="MINECRAFT">Minecraft</option>
                  <option value="ROBLOX">Dịch Vụ Cày Thuê</option>
                  <option value="DISCORD_STORE">Discord Store</option>
                  <option value="SERVICES">Dịch Vụ Thiết Kế</option>
                  <option value="DIGITAL">Sản Phẩm Số</option>
                </select>
                <input
                  placeholder="Mô tả ngắn"
                  value={newCat.description}
                  onChange={(e) =>
                    setNewCat({ ...newCat, description: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#E11D48] py-2.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
                >
                  Tạo Danh Mục
                </button>
              </form>

              <div className="space-y-2 lg:col-span-8">
                {categories.some((c) => String(c.id).startsWith("cat-")) && (
                  <div className="mb-3 flex justify-end">
                    <button
                      type="button"
                      disabled={busyId === "clear-demo-categories"}
                      onClick={clearAllDemoCategories}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa Danh Mục Mẫu Trống
                    </button>
                  </div>
                )}
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#0E0C12] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{c.name}</span>
                      <span className="ml-2 rounded bg-[#141118] px-2 py-0.5 text-[10px] text-[#FDA4AF]">
                        {c.marketplace}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[#9295A5]">
                        {c._count?.products ?? 0} sản phẩm
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteCategory(c.id)}
                        aria-label="Xóa danh mục"
                        className="rounded-lg border border-red-500/25 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ĐƠN HÀNG & XÁC THỰC THANH TOÁN */}
          {tab === "orders" && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center text-sm text-[#9295A5]">
                  Chưa có đơn hàng nào trong hệ thống.
                </div>
              ) : (
                orders.map((o) => {
                  const isPaid = o.payment?.status === "PAID";
                  return (
                    <div
                      key={o.id}
                      className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="font-display text-base font-bold text-white">
                            {o.orderNumber} — {formatMoney(o.totalCents, { exact: true })}
                          </p>
                          <p className="text-xs text-[#9295A5]">
                            {o.customerName} ({o.customerEmail}) • Discord:{" "}
                            {o.discordUsername || "Chưa có"} •{" "}
                            {formatDateLocalized(o.createdAt, locale)}
                          </p>
                          {o.payment?.transferReference && (
                            <p className="mt-1 text-xs text-[#FDA4AF]">
                              Mã chuyển khoản: {o.payment.transferReference}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                              isPaid
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-amber-500/15 text-amber-300"
                            )}
                          >
                            {isPaid ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            Thanh toán:{" "}
                            {isPaid ? "ĐÃ THANH TOÁN" : o.payment?.status || "CHỜ DUYỆT"}
                          </span>
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() => verifyOrderPayment(o.id)}
                              className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black hover:bg-emerald-400"
                            >
                              Xác Nhận Đã Thanh Toán
                            </button>
                          )}
                          {o.deliveryStatus !== "DELIVERED" && (
                            <button
                              type="button"
                              onClick={() => markOrderDelivered(o.id)}
                              className="rounded-xl bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                            >
                              Đánh Dấu Đã Bàn Giao
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 5. GIAO DỊCH */}
          {tab === "transactions" && (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#0E0C12]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] text-[#9295A5]">
                  <tr>
                    <th className="px-4 py-3">Mã Đơn Hàng</th>
                    <th className="px-4 py-3">Cổng / Phương Thức</th>
                    <th className="px-4 py-3">Số Tiền</th>
                    <th className="px-4 py-3">Trạng Thái</th>
                    <th className="px-4 py-3">Thời Gian Duyệt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {orders
                    .filter((o) => o.payment)
                    .map((o) => (
                      <tr key={o.payment.id}>
                        <td className="px-4 py-3 font-semibold text-white">
                          {o.orderNumber}
                        </td>
                        <td className="px-4 py-3 text-[#B4B7C7]">
                          {o.payment.provider}
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {formatMoney(o.payment.amountCents, { exact: true })}
                        </td>
                        <td className="px-4 py-3 text-[#FDA4AF]">
                          {o.payment.status}
                        </td>
                        <td className="px-4 py-3 text-[#9295A5]">
                          {o.payment.verifiedAt
                            ? formatDateLocalized(o.payment.verifiedAt, locale)
                            : "Chờ xác nhận"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. THÀNH VIÊN */}
          {tab === "users" && (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#0E0C12]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] text-[#9295A5]">
                  <tr>
                    <th className="px-4 py-3">Thành Viên</th>
                    <th className="px-4 py-3">Discord</th>
                    <th className="px-4 py-3">Đơn Hàng</th>
                    <th className="px-4 py-3">Quyền Hạn</th>
                    <th className="px-4 py-3 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">
                          {u.name || "Chưa đặt tên"}
                        </p>
                        <p className="text-[11px] text-[#9295A5]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-[#B4B7C7]">
                        {u.discordUsername || "—"}
                      </td>
                      <td className="px-4 py-3 text-white">
                        {u._count?.orders ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            updateUser(u.id, { role: e.target.value })
                          }
                          className="rounded-lg border border-white/10 bg-[#060609] px-2 py-1 text-xs text-white"
                        >
                          <option value="USER">USER</option>
                          <option value="MODERATOR">MODERATOR</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateUser(u.id, { suspended: !u.suspended })
                          }
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                            u.suspended
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-red-500/15 text-red-300"
                          )}
                        >
                          {u.suspended ? "Mở Khóa" : "Khóa Tài Khoản"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 7. ĐÁNH GIÁ */}
          {tab === "reviews" && (
            <div className="space-y-3">
              {reviews.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center text-sm text-[#9295A5]">
                  Chưa có đánh giá nào.
                </div>
              ) : (
                reviews.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-4 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {r.authorName} — {r.rating}/5 sao cho {r.product?.name}
                      </p>
                      <p className="mt-1 text-[#9295A5]">{r.comment}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch("/api/admin/reviews", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                id: r.id,
                                status:
                                  r.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED",
                              }),
                            });
                            if (res.ok) {
                              notify("Đã cập nhật trạng thái đánh giá");
                              loadAll();
                            }
                          } catch {
                            notify("Lỗi mạng khi cập nhật đánh giá", "info");
                          }
                        }}
                        className="rounded-lg border border-white/10 bg-[#141118] px-3 py-1.5 text-white"
                      >
                        {r.status === "PUBLISHED" ? "Ẩn" : "Hiển Thị"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch(
                              `/api/admin/reviews?id=${encodeURIComponent(r.id)}`,
                              { method: "DELETE" }
                            );
                            if (res.ok) {
                              notify("Đã xóa đánh giá");
                              loadAll();
                            }
                          } catch {
                            notify("Lỗi mạng khi xóa đánh giá", "info");
                          }
                        }}
                        className="rounded-lg bg-red-500/15 px-3 py-1.5 text-red-300"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 8. MÃ GIẢM GIÁ */}
          {tab === "discounts" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={createDiscount}
                className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5 lg:col-span-4"
              >
                <h2 className="font-display text-base font-bold text-white">
                  Tạo Mã Giảm Giá
                </h2>
                <input
                  required
                  placeholder="MÃ GIẢM GIÁ (VD: ANGEL20)"
                  value={newDisc.code}
                  onChange={(e) =>
                    setNewDisc({ ...newDisc, code: e.target.value.toUpperCase() })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs uppercase text-white"
                />
                <input
                  placeholder="Mô tả khuyến mãi"
                  value={newDisc.description}
                  onChange={(e) =>
                    setNewDisc({ ...newDisc, description: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newDisc.type}
                    onChange={(e) =>
                      setNewDisc({
                        ...newDisc,
                        type: e.target.value as "PERCENTAGE" | "FIXED_CENTS",
                      })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-2 text-xs text-white"
                  >
                    <option value="PERCENTAGE">Phần trăm (%)</option>
                    <option value="FIXED_CENTS">Cố định ($)</option>
                  </select>
                  <input
                    required
                    type="number"
                    value={newDisc.value}
                    onChange={(e) =>
                      setNewDisc({ ...newDisc, value: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#E11D48] py-2.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
                >
                  Tạo Mã Giảm Giá
                </button>
              </form>

              <div className="space-y-2.5 lg:col-span-8">
                {discounts.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#0E0C12] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{d.code}</span>
                      <span className="ml-2 text-[#FDA4AF]">
                        {d.type === "PERCENTAGE"
                          ? `Giảm ${d.value}%`
                          : `Giảm ${formatMoney(d.value, { exact: true })}`}
                      </span>
                      <p className="text-[11px] text-[#9295A5]">
                        Đã dùng {d.usedCount} lượt
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch("/api/admin/discounts", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: d.id, active: !d.active }),
                            });
                            if (res.ok) {
                              notify("Đã cập nhật mã giảm giá");
                              loadAll();
                            }
                          } catch {
                            notify("Lỗi mạng khi cập nhật mã giảm giá", "info");
                          }
                        }}
                        className={cn(
                          "rounded-lg px-3 py-1 font-semibold",
                          d.active
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-white/10 text-[#9295A5]"
                        )}
                      >
                        {d.active ? "Đang bật" : "Tạm dừng"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDiscount(d.id)}
                        aria-label="Xóa mã giảm giá"
                        className="rounded-lg border border-red-500/25 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. TICKET HỖ TRỢ */}
          {tab === "tickets" && (
            <div className="space-y-4">
              {tickets.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-10 text-center text-sm text-[#9295A5]">
                  Chưa có Ticket hỗ trợ nào.
                </div>
              ) : (
                tickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-bold text-[#FDA4AF]">
                          {t.ticketNumber}
                        </span>{" "}
                        • <strong className="text-white">{t.subject}</strong>
                        <p className="mt-0.5 text-[#9295A5]">
                          {t.email} • Discord: {t.discordUsername || "Chưa có"} •{" "}
                          {t.category}
                        </p>
                      </div>
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          try {
                            const res = await fetch("/api/admin/tickets", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                id: t.id,
                                status: e.target.value,
                              }),
                            });
                            if (res.ok) {
                              notify("Đã cập nhật trạng thái Ticket");
                              loadAll();
                            }
                          } catch {
                            notify("Lỗi mạng khi cập nhật Ticket", "info");
                          }
                        }}
                        className="rounded-lg border border-white/10 bg-[#060609] px-2.5 py-1 text-white"
                      >
                        <option value="OPEN">ĐANG MỞ (OPEN)</option>
                        <option value="IN_PROGRESS">ĐANG XỬ LÝ</option>
                        <option value="RESOLVED">ĐÃ GIẢI QUYẾT</option>
                        <option value="CLOSED">ĐÃ ĐÓNG</option>
                      </select>
                    </div>
                    <p className="mt-3 rounded-xl bg-[#060609] p-3 text-[#D6D8E4]">
                      {t.message}
                    </p>
                    {t.adminReply && (
                      <div className="mt-2.5 rounded-xl border border-[#E11D48]/30 bg-[#E11D48]/10 p-3 text-[#FECDD3]">
                        <strong>Phản hồi hiện tại:</strong> {t.adminReply}
                      </div>
                    )}
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={ticketReplies[t.id] || ""}
                        onChange={(e) =>
                          setTicketReplies((prev) => ({
                            ...prev,
                            [t.id]: e.target.value,
                          }))
                        }
                        placeholder="Nhập nội dung phản hồi cho khách hàng..."
                        className="h-9 flex-1 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => sendTicketReply(t.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E11D48] px-3.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Gửi
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 10 & 11. CẤU HÌNH DISCORD & WEBSITE */}
          {(tab === "discord" || tab === "config") && siteCfg && (
            <form
              onSubmit={saveConfig}
              className="grid gap-6 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-6 lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-white">
                  {tab === "discord"
                    ? "Liên Kết Discord & Thông Báo Webhook"
                    : "Cấu Hình Website & Tài Khoản Ngân Hàng"}
                </h2>

                {tab === "discord" ? (
                  <>
                    <div>
                      <label className="text-xs text-[#D6D8E4]">
                        Link Mời Server Discord
                      </label>
                      <input
                        type="url"
                        required
                        value={siteCfg.discordInviteUrl || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            discordInviteUrl: e.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#D6D8E4]">
                        Link Kênh Mở Ticket Discord
                      </label>
                      <input
                        type="url"
                        required
                        value={siteCfg.discordTicketUrl || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            discordTicketUrl: e.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                      />
                    </div>
                    <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-white">
                      <input
                        type="checkbox"
                        checked={Boolean(siteCfg.discordWebhookEnabled)}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            discordWebhookEnabled: e.target.checked,
                          })
                        }
                        className="accent-[#E11D48]"
                      />
                      Kích hoạt thông báo Discord Webhook
                    </label>
                    <div className="grid grid-cols-2 gap-3 pt-1 text-xs text-[#D6D8E4]">
                      {[
                        ["notifyNewOrder", "Thông báo khi có đơn mới"],
                        ["notifyPaymentVerified", "Thông báo khi duyệt thanh toán"],
                        ["notifySupportTicket", "Thông báo khi có Ticket mới"],
                        ["notifyDelivery", "Thông báo khi hoàn tất bàn giao"],
                      ].map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(siteCfg[key])}
                            onChange={(e) =>
                              setSiteCfg({
                                ...siteCfg,
                                [key]: e.target.checked,
                              })
                            }
                            className="accent-[#E11D48]"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-xs text-[#D6D8E4]">
                          Tên Website / Studio
                        </label>
                        <input
                          value={siteCfg.siteName || ""}
                          onChange={(e) =>
                            setSiteCfg({ ...siteCfg, siteName: e.target.value })
                          }
                          className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#D6D8E4]">Slogan</label>
                        <input
                          value={siteCfg.slogan || ""}
                          onChange={(e) =>
                            setSiteCfg({ ...siteCfg, slogan: e.target.value })
                          }
                          className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs text-[#D6D8E4]">
                          Nội Dung Thanh Thông Báo Đầu Trang
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-[#FDA4AF]">
                          <input
                            type="checkbox"
                            checked={Boolean(siteCfg.announcementActive)}
                            onChange={(e) =>
                              setSiteCfg({
                                ...siteCfg,
                                announcementActive: e.target.checked,
                              })
                            }
                            className="accent-[#E11D48]"
                          />
                          Hiển thị thanh thông báo
                        </label>
                      </div>
                      <input
                        value={siteCfg.announcementText || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            announcementText: e.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        placeholder="Tên ngân hàng (VD: ACB)"
                        value={siteCfg.manualBankName || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            manualBankName: e.target.value,
                          })
                        }
                        className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                      />
                      <input
                        placeholder="Tên chủ tài khoản"
                        value={siteCfg.manualBankAccountName || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            manualBankAccountName: e.target.value,
                          })
                        }
                        className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                      />
                      <input
                        placeholder="Số tài khoản"
                        value={siteCfg.manualBankAccountNumber || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            manualBankAccountNumber: e.target.value,
                          })
                        }
                        className="h-10 rounded-xl border border-white/10 bg-[#060609] px-3 text-xs text-white"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu Cấu Hình
                </button>
              </div>

              {/* Thẻ kiểm tra trạng thái tích hợp máy chủ */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#060609] p-5 lg:col-span-5">
                <h3 className="font-display text-sm font-bold text-white">
                  Trạng Thái Tích Hợp Máy Chủ
                </h3>
                <p className="mt-1 text-[11px] text-[#9295A5]">
                  Mọi khóa bí mật luôn được bảo vệ phía server (biến môi trường
                  Vercel), tuyệt đối không lộ ra trình duyệt.
                </p>
                {integrations && (
                  <ul className="mt-4 space-y-2.5 text-xs">
                    {[
                      ["Discord OAuth2", integrations.discordOAuthConfigured],
                      ["Discord Webhook", integrations.discordWebhookConfigured],
                      [
                        "Discord Bot REST (Cấp Role)",
                        integrations.discordBotRestConfigured,
                      ],
                      ["Lưu Trữ Tệp S3", integrations.storageConfigured],
                      [
                        "Cổng Thanh Toán Tự Động",
                        integrations.paymentGatewayConfigured,
                      ],
                    ].map(([label, ready]) => (
                      <li
                        key={String(label)}
                        className="flex items-center justify-between"
                      >
                        <span className="text-[#D6D8E4]">{label}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                            ready
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-amber-500/15 text-amber-300"
                          )}
                        >
                          {ready ? "Đã kích hoạt" : "Chưa cấu hình"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
