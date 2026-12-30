"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  FolderTree,
  Globe,
  Loader2,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShoppingBag,
  Star,
  Tag,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";
import { cn, formatCurrencyExact, formatDate } from "@/lib/utils";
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

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: FolderTree },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "transactions", label: "Transactions", icon: CreditCard },
  { id: "users", label: "Users", icon: Users },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "discounts", label: "Discounts", icon: Tag },
  { id: "tickets", label: "Support", icon: Ticket },
  { id: "discord", label: "Discord", icon: MessageSquare },
  { id: "config", label: "Site Config", icon: Globe },
];

/* eslint-disable @typescript-eslint/no-explicit-any */
export function AdminDashboardClient({ adminEmail }: { adminEmail: string }) {
  const { notify } = useStore();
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
  const [siteCfg, setSiteCfg] = useState<any>(null);
  const [integrations, setIntegrations] = useState<any>(null);

  // Create Product form state
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: "",
    shortDescription: "",
    description: "",
    marketplace: "FIVEM",
    categoryId: "",
    priceDollars: "29",
    compareAtDollars: "",
    isFree: false,
    thumbnailUrl: "/images/prod-fivem-mdt.jpg",
    frameworks: "QBCore, QBOX, ESX",
    tags: "fivem, script",
    fileKey: "",
    version: "1.0.0",
  });

  // Create Category form
  const [newCat, setNewCat] = useState({
    name: "",
    marketplace: "FIVEM",
    description: "",
  });

  // Create Discount form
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
        fetch("/api/admin/overview").then((r) => r.json()),
        fetch("/api/admin/products").then((r) => r.json()),
        fetch("/api/admin/categories").then((r) => r.json()),
        fetch("/api/admin/orders").then((r) => r.json()),
        fetch("/api/admin/users").then((r) => r.json()),
        fetch("/api/admin/reviews").then((r) => r.json()),
        fetch("/api/admin/discounts").then((r) => r.json()),
        fetch("/api/admin/tickets").then((r) => r.json()),
        fetch("/api/admin/config").then((r) => r.json()),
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
        if (ca.categories?.length && !newProd.categoryId) {
          setNewProd((prev) => ({ ...prev, categoryId: ca.categories[0].id }));
        }
      }
    } catch {
      setError("Failed to load admin telemetry.");
    } finally {
      setLoading(false);
    }
  }, [newProd.categoryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newProd.name,
        shortDescription: newProd.shortDescription,
        description: newProd.description,
        marketplace: newProd.marketplace,
        categoryId: newProd.categoryId || categories[0]?.id,
        priceCents: newProd.isFree
          ? 0
          : Math.round(Number(newProd.priceDollars || 0) * 100),
        compareAtCents: newProd.compareAtDollars
          ? Math.round(Number(newProd.compareAtDollars) * 100)
          : null,
        isFree: newProd.isFree,
        thumbnailUrl: newProd.thumbnailUrl,
        galleryUrls: [newProd.thumbnailUrl],
        frameworks: newProd.frameworks
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        tags: newProd.tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        fileKey: newProd.fileKey || null,
        version: newProd.version,
        status: "PUBLISHED",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Failed to create product", "info");
      return;
    }
    notify("Product created");
    setShowNewProduct(false);
    setNewProd((p) => ({
      ...p,
      name: "",
      shortDescription: "",
      description: "",
    }));
    loadAll();
  }

  async function toggleProductStatus(id: string, currentStatus: string) {
    const next = currentStatus === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      notify(`Product marked ${next}`);
      loadAll();
    }
  }

  async function deleteProduct(id: string) {
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Product removed/archived");
      loadAll();
    }
  }

  async function verifyOrderPayment(orderId: string) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentStatus: "PAID", status: "COMPLETED" }),
    });
    if (res.ok) {
      notify("Payment verified — downloads & Discord alerts triggered");
      loadAll();
    }
  }

  async function markOrderDelivered(orderId: string) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliveryStatus: "DELIVERED" }),
    });
    if (res.ok) {
      notify("Order marked Delivered");
      loadAll();
    }
  }

  async function updateUser(
    userId: string,
    payload: { role?: string; suspended?: boolean }
  ) {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Update failed", "info");
      return;
    }
    notify("User updated");
    loadAll();
  }

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newCat),
    });
    if (res.ok) {
      notify("Category created");
      setNewCat({ name: "", marketplace: "FIVEM", description: "" });
      loadAll();
    }
  }

  async function createDiscount(e: React.FormEvent) {
    e.preventDefault();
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
    if (res.ok) {
      notify("Discount code created");
      setNewDisc({
        code: "",
        description: "",
        type: "PERCENTAGE",
        value: "15",
        minOrderDollars: "0",
      });
      loadAll();
    }
  }

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!siteCfg) return;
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
    if (res.ok) {
      notify("Configuration saved");
      loadAll();
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#8B5CF6]/30 bg-[#11131B] p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B5CF6]/20 text-[#C4B5FD] ring-1 ring-[#8B5CF6]/40">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              ANGELOFKBM Admin Console
            </h1>
            <p className="text-xs text-[#9295A5]">
              Server-verified RBAC session: {adminEmail}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171923] px-4 py-2 text-xs font-semibold text-white hover:border-[#8B5CF6]"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Refresh Data
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-4">
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
              tab === t.id
                ? "bg-[#8B5CF6] text-white"
                : "bg-[#11131B] text-[#9295A5] hover:text-white"
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-sm text-[#9295A5]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#8B5CF6]" />
          Loading real-time admin data...
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
          {error}
        </div>
      ) : (
        <div className="mt-6">
          {/* 1. OVERVIEW */}
          {tab === "overview" && overview && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {[
                  {
                    label: "Verified Revenue",
                    value: formatCurrencyExact(overview.stats.totalRevenueCents),
                  },
                  { label: "Total Orders", value: overview.stats.totalOrders },
                  {
                    label: "Pending Orders",
                    value: overview.stats.pendingOrders,
                  },
                  { label: "Total Users", value: overview.stats.totalUsers },
                  {
                    label: "Total Products",
                    value: overview.stats.totalProducts,
                  },
                  { label: "Open Tickets", value: overview.stats.openTickets },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-4"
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
                <div className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5">
                  <h2 className="font-display text-base font-bold text-white">
                    Recent Orders
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {overview.recentOrders.map((o: any) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between rounded-xl bg-[#171923] px-4 py-3 text-xs"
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
                            {formatCurrencyExact(o.totalCents)}
                          </p>
                          <p className="text-[11px] text-[#C4B5FD]">
                            {o.payment?.status || o.status}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5">
                  <h2 className="font-display text-base font-bold text-white">
                    Recent Support Tickets
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {overview.recentTickets.map((t: any) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-xl bg-[#171923] px-4 py-3 text-xs"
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
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS */}
          {tab === "products" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">
                  Product Management ({products.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewProduct((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Plus className="h-4 w-4" />
                  Create Product
                </button>
              </div>

              {showNewProduct && (
                <form
                  onSubmit={handleCreateProduct}
                  className="grid gap-4 rounded-2xl border border-[#8B5CF6]/35 bg-[#11131B] p-6 sm:grid-cols-2"
                >
                  <input
                    required
                    placeholder="Product Name"
                    value={newProd.name}
                    onChange={(e) =>
                      setNewProd({ ...newProd, name: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                  />
                  <select
                    value={newProd.marketplace}
                    onChange={(e) =>
                      setNewProd({ ...newProd, marketplace: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                  >
                    <option value="FIVEM">FiveM</option>
                    <option value="MINECRAFT">Minecraft</option>
                    <option value="ROBLOX">Roblox Services</option>
                    <option value="DISCORD_STORE">Discord Store</option>
                    <option value="SERVICES">Services</option>
                    <option value="DIGITAL">Digital</option>
                  </select>
                  <select
                    value={newProd.categoryId}
                    onChange={(e) =>
                      setNewProd({ ...newProd, categoryId: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.marketplace} — {c.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Price USD"
                      value={newProd.priceDollars}
                      onChange={(e) =>
                        setNewProd({ ...newProd, priceDollars: e.target.value })
                      }
                      className="h-10 flex-1 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Compare-at USD"
                      value={newProd.compareAtDollars}
                      onChange={(e) =>
                        setNewProd({
                          ...newProd,
                          compareAtDollars: e.target.value,
                        })
                      }
                      className="h-10 flex-1 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                    />
                  </div>
                  <input
                    required
                    placeholder="Short Description (10+ chars)"
                    value={newProd.shortDescription}
                    onChange={(e) =>
                      setNewProd({
                        ...newProd,
                        shortDescription: e.target.value,
                      })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white sm:col-span-2"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Full Product Description (20+ chars)"
                    value={newProd.description}
                    onChange={(e) =>
                      setNewProd({ ...newProd, description: e.target.value })
                    }
                    className="rounded-xl border border-white/10 bg-[#08090D] p-3 text-xs text-white sm:col-span-2"
                  />
                  <input
                    placeholder="Thumbnail URL (e.g. /images/prod-fivem-mdt.jpg)"
                    value={newProd.thumbnailUrl}
                    onChange={(e) =>
                      setNewProd({ ...newProd, thumbnailUrl: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                  />
                  <input
                    placeholder="S3 File Key (e.g. fivem/scripts/my-pack.zip)"
                    value={newProd.fileKey}
                    onChange={(e) =>
                      setNewProd({ ...newProd, fileKey: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                  />
                  <div className="flex items-center justify-between sm:col-span-2">
                    <label className="flex items-center gap-2 text-xs text-[#D6D8E4]">
                      <input
                        type="checkbox"
                        checked={newProd.isFree}
                        onChange={(e) =>
                          setNewProd({ ...newProd, isFree: e.target.checked })
                        }
                        className="accent-[#8B5CF6]"
                      />
                      Free Release ($0)
                    </label>
                    <button
                      type="submit"
                      className="rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      Save &amp; Publish Product
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#11131B]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.07] text-[#9295A5]">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-semibold text-white">
                          {p.name}
                          <div className="text-[11px] font-normal text-[#9295A5]">
                            /{p.slug} • v{p.version}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#B4B7C7]">
                          {p.category?.name}
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {p.isFree ? "FREE" : formatCurrencyExact(p.priceCents)}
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
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => toggleProductStatus(p.id, p.status)}
                              className="rounded-lg border border-white/10 bg-[#171923] px-2.5 py-1 text-[11px] text-white hover:border-[#8B5CF6]"
                            >
                              {p.status === "PUBLISHED"
                                ? "Unpublish"
                                : "Publish"}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProduct(p.id)}
                              className="rounded-lg border border-red-500/25 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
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

          {/* 3. CATEGORIES */}
          {tab === "categories" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={createCategory}
                className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#11131B] p-5 lg:col-span-4"
              >
                <h2 className="font-display text-base font-bold text-white">
                  Add Category
                </h2>
                <input
                  required
                  placeholder="Category Name"
                  value={newCat.name}
                  onChange={(e) =>
                    setNewCat({ ...newCat, name: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                />
                <select
                  value={newCat.marketplace}
                  onChange={(e) =>
                    setNewCat({ ...newCat, marketplace: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                >
                  <option value="FIVEM">FiveM</option>
                  <option value="MINECRAFT">Minecraft</option>
                  <option value="ROBLOX">Roblox</option>
                  <option value="DISCORD_STORE">Discord Store</option>
                  <option value="SERVICES">Services</option>
                  <option value="DIGITAL">Digital</option>
                </select>
                <input
                  placeholder="Short description"
                  value={newCat.description}
                  onChange={(e) =>
                    setNewCat({ ...newCat, description: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#8B5CF6] py-2.5 text-xs font-semibold text-white"
                >
                  Create Category
                </button>
              </form>

              <div className="space-y-2 lg:col-span-8">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#11131B] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{c.name}</span>
                      <span className="ml-2 rounded bg-[#171923] px-2 py-0.5 text-[10px] text-[#C4B5FD]">
                        {c.marketplace}
                      </span>
                    </div>
                    <span className="text-[#9295A5]">
                      {c._count?.products ?? 0} products
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ORDERS & PAYMENT VERIFICATION */}
          {tab === "orders" && (
            <div className="space-y-4">
              {orders.map((o) => {
                const isPaid = o.payment?.status === "PAID";
                return (
                  <div
                    key={o.id}
                    className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-display text-base font-bold text-white">
                          {o.orderNumber} — {formatCurrencyExact(o.totalCents)}
                        </p>
                        <p className="text-xs text-[#9295A5]">
                          {o.customerName} ({o.customerEmail}) • Discord:{" "}
                          {o.discordUsername || "N/A"} •{" "}
                          {formatDate(o.createdAt)}
                        </p>
                        {o.payment?.transferReference && (
                          <p className="mt-1 text-xs text-[#C4B5FD]">
                            Transfer Ref: {o.payment.transferReference}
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
                          Payment: {o.payment?.status || "PENDING"}
                        </span>
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => verifyOrderPayment(o.id)}
                            className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black hover:bg-emerald-400"
                          >
                            Verify Payment (Mark Paid)
                          </button>
                        )}
                        {o.deliveryStatus !== "DELIVERED" && (
                          <button
                            type="button"
                            onClick={() => markOrderDelivered(o.id)}
                            className="rounded-xl bg-[#6366F1] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5558E6]"
                          >
                            Mark Delivered
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 5. TRANSACTIONS */}
          {tab === "transactions" && (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#11131B]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] text-[#9295A5]">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Provider</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Verified At</th>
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
                          {formatCurrencyExact(o.payment.amountCents)}
                        </td>
                        <td className="px-4 py-3 text-[#C4B5FD]">
                          {o.payment.status}
                        </td>
                        <td className="px-4 py-3 text-[#9295A5]">
                          {o.payment.verifiedAt
                            ? formatDate(o.payment.verifiedAt)
                            : "Awaiting verification"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. USERS */}
          {tab === "users" && (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#11131B]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.07] text-[#9295A5]">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Discord</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">
                          {u.name || "Unnamed"}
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
                          className="rounded-lg border border-white/10 bg-[#08090D] px-2 py-1 text-xs text-white"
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
                          {u.suspended ? "Unsuspend" : "Suspend"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 7. REVIEWS */}
          {tab === "reviews" && (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#11131B] p-4 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {r.authorName} — {r.rating}/5 on {r.product?.name}
                    </p>
                    <p className="mt-1 text-[#9295A5]">{r.comment}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/admin/reviews", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: r.id,
                            status:
                              r.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED",
                          }),
                        });
                        loadAll();
                      }}
                      className="rounded-lg border border-white/10 bg-[#171923] px-3 py-1.5 text-white"
                    >
                      {r.status === "PUBLISHED" ? "Hide" : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/reviews?id=${r.id}`, {
                          method: "DELETE",
                        });
                        loadAll();
                      }}
                      className="rounded-lg bg-red-500/15 px-3 py-1.5 text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 8. DISCOUNTS */}
          {tab === "discounts" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={createDiscount}
                className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#11131B] p-5 lg:col-span-4"
              >
                <h2 className="font-display text-base font-bold text-white">
                  Create Promo Code
                </h2>
                <input
                  required
                  placeholder="CODE (e.g. LAUNCH20)"
                  value={newDisc.code}
                  onChange={(e) =>
                    setNewDisc({ ...newDisc, code: e.target.value.toUpperCase() })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs uppercase text-white"
                />
                <input
                  placeholder="Description"
                  value={newDisc.description}
                  onChange={(e) =>
                    setNewDisc({ ...newDisc, description: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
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
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-2 text-xs text-white"
                  >
                    <option value="PERCENTAGE">Percent (%)</option>
                    <option value="FIXED_CENTS">Fixed ($)</option>
                  </select>
                  <input
                    required
                    type="number"
                    value={newDisc.value}
                    onChange={(e) =>
                      setNewDisc({ ...newDisc, value: e.target.value })
                    }
                    className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#8B5CF6] py-2.5 text-xs font-semibold text-white"
                >
                  Create Discount
                </button>
              </form>

              <div className="space-y-2.5 lg:col-span-8">
                {discounts.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#11131B] px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{d.code}</span>
                      <span className="ml-2 text-[#C4B5FD]">
                        {d.type === "PERCENTAGE"
                          ? `${d.value}% OFF`
                          : `${formatCurrencyExact(d.value)} OFF`}
                      </span>
                      <p className="text-[11px] text-[#9295A5]">
                        Used {d.usedCount} times
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch("/api/admin/discounts", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: d.id, active: !d.active }),
                        });
                        loadAll();
                      }}
                      className={cn(
                        "rounded-lg px-3 py-1 font-semibold",
                        d.active
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-white/10 text-[#9295A5]"
                      )}
                    >
                      {d.active ? "Active" : "Paused"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. SUPPORT TICKETS */}
          {tab === "tickets" && (
            <div className="space-y-4">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-[#C4B5FD]">
                        {t.ticketNumber}
                      </span>{" "}
                      • <strong className="text-white">{t.subject}</strong>
                      <p className="mt-0.5 text-[#9295A5]">
                        {t.email} • Discord: {t.discordUsername || "N/A"} •{" "}
                        {t.category}
                      </p>
                    </div>
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        await fetch("/api/admin/tickets", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: t.id,
                            status: e.target.value,
                          }),
                        });
                        loadAll();
                      }}
                      className="rounded-lg border border-white/10 bg-[#08090D] px-2.5 py-1 text-white"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                  <p className="mt-3 rounded-xl bg-[#08090D] p-3 text-[#D6D8E4]">
                    {t.message}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* 10 & 11. DISCORD & SITE CONFIG */}
          {(tab === "discord" || tab === "config") && siteCfg && (
            <form
              onSubmit={saveConfig}
              className="grid gap-6 rounded-2xl border border-white/[0.07] bg-[#11131B] p-6 lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-white">
                  {tab === "discord"
                    ? "Discord Links & Notification Toggles"
                    : "Website & Manual Payment Configuration"}
                </h2>

                {tab === "discord" ? (
                  <>
                    <div>
                      <label className="text-xs text-[#D6D8E4]">
                        Discord Invite URL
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
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#D6D8E4]">
                        Discord Ticket Channel URL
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
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-[#D6D8E4]">
                      {[
                        ["notifyNewOrder", "Notify on New Orders"],
                        ["notifyPaymentVerified", "Notify on Payment Verified"],
                        ["notifySupportTicket", "Notify on Support Tickets"],
                        ["notifyDelivery", "Notify on Order Delivery"],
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
                            className="accent-[#8B5CF6]"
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
                          Site Name
                        </label>
                        <input
                          value={siteCfg.siteName || ""}
                          onChange={(e) =>
                            setSiteCfg({ ...siteCfg, siteName: e.target.value })
                          }
                          className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#D6D8E4]">Slogan</label>
                        <input
                          value={siteCfg.slogan || ""}
                          onChange={(e) =>
                            setSiteCfg({ ...siteCfg, slogan: e.target.value })
                          }
                          className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-[#D6D8E4]">
                        Top Announcement Banner Text
                      </label>
                      <input
                        value={siteCfg.announcementText || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            announcementText: e.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        placeholder="Bank Name"
                        value={siteCfg.manualBankName || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            manualBankName: e.target.value,
                          })
                        }
                        className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                      />
                      <input
                        placeholder="Account Holder Name"
                        value={siteCfg.manualBankAccountName || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            manualBankAccountName: e.target.value,
                          })
                        }
                        className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                      />
                      <input
                        placeholder="Account Number"
                        value={siteCfg.manualBankAccountNumber || ""}
                        onChange={(e) =>
                          setSiteCfg({
                            ...siteCfg,
                            manualBankAccountNumber: e.target.value,
                          })
                        }
                        className="h-10 rounded-xl border border-white/10 bg-[#08090D] px-3 text-xs text-white"
                      />
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Settings
                </button>
              </div>

              {/* Environment Readiness Card (never exposes secret values!) */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#08090D] p-5 lg:col-span-5">
                <h3 className="font-display text-sm font-bold text-white">
                  Server Integration Status
                </h3>
                <p className="mt-1 text-[11px] text-[#9295A5]">
                  Secrets remain strictly server-side in environment variables.
                </p>
                {integrations && (
                  <ul className="mt-4 space-y-2.5 text-xs">
                    {[
                      ["Discord OAuth2", integrations.discordOAuthConfigured],
                      ["Discord Webhooks", integrations.discordWebhookConfigured],
                      ["Discord Bot REST Role Sync", integrations.discordBotRestConfigured],
                      ["S3 Asset Storage", integrations.storageConfigured],
                      ["Payment Gateway", integrations.paymentGatewayConfigured],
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
                          {ready ? "Configured" : "Env Pending"}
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
