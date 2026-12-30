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
import { cn, formatCurrencyExact, formatDate } from "@/lib/utils";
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
  items: Array<{ id: string; productName: string; quantity: number; unitPriceCents: number }>;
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
  { id: "overview", label: "Profile", icon: User },
  { id: "orders", label: "Orders", icon: Package },
  { id: "downloads", label: "Downloads", icon: Download },
  { id: "wishlist", label: "Wishlist", icon: Heart },
  { id: "discord", label: "Discord", icon: MessageSquare },
  { id: "tickets", label: "Tickets", icon: Ticket },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

export function UserDashboardClient({
  user,
  orders,
  downloads,
  tickets,
  allProducts,
  initialTab = "overview",
}: UserDashboardClientProps) {
  const { wishlistIds, siteConfig, notify } = useStore();
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : "overview"
  );

  // Settings form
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
        setProfileMsg(data.error || "Could not update profile.");
      } else {
        setProfileMsg("Profile updated successfully.");
        notify("Profile saved");
      }
    } catch {
      setProfileMsg("Network error saving profile.");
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
        setDownloadFeedback(data.error || "Download unavailable.");
      } else if (data.downloadUrl) {
        window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
        notify("Secure download started");
      }
    } catch {
      setDownloadFeedback("Network error requesting secure download.");
    } finally {
      setDownloadingId(null);
    }
  }

  // Guest fallback view — still lets guests inspect their saved local wishlist cleanly!
  if (!user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-8 text-center">
          <User className="mx-auto h-10 w-10 text-[#8B5CF6]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Sign In to Access Your Full User Dashboard
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#9295A5]">
            Track orders, download verified FiveM &amp; Minecraft assets, link
            your Discord account for customer role sync, and view support
            tickets.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/auth/signin?callbackUrl=/dashboard"
              className="rounded-xl bg-[#8B5CF6] px-6 py-3 text-sm font-semibold text-white hover:bg-[#7C3AED]"
            >
              Sign In
            </Link>
            <Link
              href="/auth/signup"
              className="rounded-xl border border-white/10 bg-[#171923] px-6 py-3 text-sm font-semibold text-white hover:border-[#8B5CF6]"
            >
              Create Account
            </Link>
          </div>
        </div>

        {/* Local Guest Wishlist Preview */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-bold text-white">
            Saved Wishlist ({wishlistedProducts.length})
          </h2>
          {wishlistedProducts.length > 0 ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {wishlistedProducts.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-[#9295A5]">
              You haven&apos;t saved any releases yet. Tap the heart icon on any
              product card to save it here.
            </p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* User Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/[0.08] bg-[#11131B] p-6">
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-[#171923] ring-1 ring-[#8B5CF6]/40">
            {user.discordAvatar || user.image ? (
              <Image
                src={user.discordAvatar || user.image!}
                alt={user.name || "User avatar"}
                fill
                sizes="56px"
                className="object-cover"
              />
            ) : (
              <User className="h-6 w-6 text-[#C4B5FD]" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-white">
                {user.name || "Vault Member"}
              </h1>
              <span className="rounded-md bg-[#8B5CF6]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#C4B5FD]">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6]/15 px-3.5 py-2 text-xs font-semibold text-[#C4B5FD] ring-1 ring-[#8B5CF6]/40 hover:bg-[#8B5CF6] hover:text-white"
            >
              <Shield className="h-3.5 w-3.5" />
              Admin Panel
            </Link>
          )}
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#171923] px-3.5 py-2 text-xs font-semibold text-[#9295A5] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition",
              activeTab === tab.id
                ? "bg-[#8B5CF6] text-white"
                : "bg-[#11131B] text-[#9295A5] hover:text-white"
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="mt-6">
        {activeTab === "overview" && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Orders", value: orders.length },
              { label: "Verified Downloads", value: downloads.length },
              { label: "Wishlist Items", value: wishlistedProducts.length },
              {
                label: "Discord Status",
                value: user.discordId
                  ? "Linked"
                  : user.discordUsername
                    ? "Handle Set"
                    : "Not Linked",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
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
              <div className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-10 text-center">
                <p className="text-sm text-[#9295A5]">
                  You haven&apos;t placed any orders yet.
                </p>
                <Link
                  href="/store"
                  className="mt-4 inline-flex rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white"
                >
                  Explore Store
                </Link>
              </div>
            ) : (
              orders.map((order) => {
                const paid =
                  order.payment?.status === "PAID" || order.totalCents === 0;
                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <Link
                          href={`/orders/${order.orderNumber}`}
                          className="font-display text-base font-bold text-white hover:text-[#C4B5FD]"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="text-xs text-[#9295A5]">
                          {formatDate(order.createdAt)} •{" "}
                          {order.paymentMethod.replaceAll("_", " ")}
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
                          {order.payment?.status || order.status}
                        </span>
                        <span className="font-display text-base font-bold text-white">
                          {formatCurrencyExact(order.totalCents)}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3 text-xs text-[#B4B7C7]">
                      {order.items.map((item) => (
                        <span
                          key={item.id}
                          className="rounded-lg bg-[#171923] px-2.5 py-1"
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
              <div className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-10 text-center text-sm text-[#9295A5]">
                No unlocked digital downloads yet. Downloads appear here
                automatically once payment is verified.
              </div>
            ) : (
              downloads.map((dl) => (
                <div
                  key={dl.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
                >
                  <div>
                    <Link
                      href={`/product/${dl.product.slug}`}
                      className="font-display text-base font-bold text-white hover:text-[#C4B5FD]"
                    >
                      {dl.product.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#9295A5]">
                      v{dl.product.version} • Order {dl.order.orderNumber} •
                      Downloads used: {dl.downloadCount}/{dl.maxDownloads}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingId === dl.id}
                    onClick={() => handleDownload(dl.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
                  >
                    {downloadingId === dl.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Secure Download
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "wishlist" && (
          <div>
            {wishlistedProducts.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-10 text-center text-sm text-[#9295A5]">
                Your wishlist is empty.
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
          <div className="max-w-2xl rounded-2xl border border-white/[0.07] bg-[#11131B] p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Discord Account Connection
            </h2>
            <p className="mt-1.5 text-xs text-[#9295A5]">
              Link your Discord profile to enable automated Customer Role sync
              and seamless Discord Store ticket lookups.
            </p>

            <div className="mt-5 rounded-xl border border-white/10 bg-[#08090D] p-4 text-sm">
              {user.discordId ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-emerald-400">
                      Connected via Discord OAuth2
                    </p>
                    <p className="mt-1 text-xs text-[#D6D8E4]">
                      Username: <strong>{user.discordUsername}</strong> • ID:{" "}
                      <code>{user.discordId}</code>
                    </p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#D6D8E4]">
                    Current handle on file:{" "}
                    <strong>{user.discordUsername || "Not set"}</strong>
                  </p>
                  <button
                    type="button"
                    disabled={!siteConfig.discordOAuthConfigured}
                    onClick={() =>
                      signIn("discord", { callbackUrl: "/dashboard?tab=discord" })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Connect Discord OAuth2
                  </button>
                  {!siteConfig.discordOAuthConfigured && (
                    <p className="text-[11px] text-[#9295A5]">
                      Discord OAuth2 credentials (<code>DISCORD_CLIENT_ID</code>
                      /<code>DISCORD_CLIENT_SECRET</code>) are not configured on
                      this server yet. You can still set your Discord username
                      in Settings.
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
                className="rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white"
              >
                New Support Ticket
              </Link>
            </div>
            {tickets.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-10 text-center text-sm text-[#9295A5]">
                No support tickets submitted yet.
              </div>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-[#C4B5FD]">
                        {t.ticketNumber}
                      </span>
                      <h3 className="font-display text-base font-bold text-white">
                        {t.subject}
                      </h3>
                    </div>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                      {t.status}
                    </span>
                  </div>
                  {t.adminReply && (
                    <div className="mt-3 rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-3 text-xs text-[#E5E7EB]">
                      <strong className="text-[#C4B5FD]">Staff Reply:</strong>{" "}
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
            className="max-w-xl space-y-4 rounded-2xl border border-white/[0.07] bg-[#11131B] p-6"
          >
            <h2 className="font-display text-lg font-bold text-white">
              Account Settings
            </h2>
            <div>
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#D6D8E4]">
                Discord Username
              </label>
              <input
                type="text"
                value={discordHandle}
                onChange={(e) => setDiscordHandle(e.target.value)}
                placeholder="e.g. player_dev"
                className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            {profileMsg && (
              <p className="text-xs text-[#C4B5FD]">{profileMsg}</p>
            )}
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Changes
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
