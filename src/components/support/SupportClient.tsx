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

const FAQS = [
  {
    q: "How do I receive my FiveM or Minecraft digital files after purchase?",
    a: "Once payment is verified (automatically via configured payment gateway or confirmed by staff for Manual Bank Transfer / Discord Ticket orders), your order transitions to Paid and secure download links immediately unlock inside your User Dashboard -> Downloads.",
  },
  {
    q: "How does Manual Bank Transfer verification work?",
    a: "When you place an order with Manual Bank Transfer, ANGELOFKBM STORE generates a unique Order ID (AKBM-YYYYMMDD-XXXXXX). Include that Order ID in your bank transfer memo and submit the transfer reference or open a Discord verification ticket. We never mark unpaid orders as paid until verified.",
  },
  {
    q: "Do Roblox services ever require my Roblox password or cookies?",
    a: "Never. ANGELOFKBM STORE strictly forbids requesting or storing Roblox passwords, 2FA codes, or .ROBLOSECURITY cookies. All Roblox leveling, quest, raid, and grinding services run via live co-op invites inside our private VIP servers while you stay on your own account.",
  },
  {
    q: "Which FiveM frameworks and Minecraft loaders are supported?",
    a: "Each FiveM listing explicitly lists compatibility across ESX, QBCore, QBOX, OX, and Standalone. Each Minecraft listing explicitly labels support for Forge, Fabric, NeoForge, Paper, and Spigot.",
  },
  {
    q: "How does Discord account linking & role assignment work?",
    a: "Sign in with Discord OAuth2 or connect your Discord profile from User Dashboard. When a qualifying purchase is verified, our backend Discord REST integration assigns your verified Customer Role and notifies our order channel.",
  },
  {
    q: "Can I commission custom scripts, maps, or full server builds?",
    a: "Yes! Visit the Services page or open a Commission Ticket in our Discord server with your framework, goals, and timeline to receive a clear milestone quote.",
  },
];

export function SupportClient() {
  const { siteConfig } = useStore();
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
        setError(data.error || "Unable to create support ticket.");
      } else {
        setCreatedTicket(data.ticket.ticketNumber);
        setSubject("");
        setMessage("");
      }
    } catch {
      setError("Network error while creating ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-8 sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
          <HelpCircle className="h-3.5 w-3.5" />
          Support Center
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
          How Can We Help?
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#9295A5] sm:text-base">
          Browse answers to common billing, installation, and Discord Store
          questions, or submit a support ticket directly to our engineering &amp;
          fulfillment team.
        </p>

        {/* Quick Contact Cards */}
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3.5 rounded-2xl border border-[#6366F1]/35 bg-[#6366F1]/10 p-4 transition hover:bg-[#6366F1]/20"
          >
            <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-[#C7D2FE]" />
            <div>
              <p className="flex items-center gap-1 text-sm font-bold text-white">
                Discord Support Ticket
                <ArrowUpRight className="h-3.5 w-3.5" />
              </p>
              <p className="mt-1 text-xs text-[#C7D2FE]/80">
                Fastest path for order verification, installation help, and live
                Roblox scheduling.
              </p>
            </div>
          </a>

          <a
            href={siteConfig.discordInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#171923] p-4 transition hover:border-[#8B5CF6]/50"
          >
            <MessageSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#8B5CF6]" />
            <div>
              <p className="flex items-center gap-1 text-sm font-bold text-white">
                Community Discord
                <ArrowUpRight className="h-3.5 w-3.5" />
              </p>
              <p className="mt-1 text-xs text-[#9295A5]">
                Join developer channels, changelogs, and announcements.
              </p>
            </div>
          </a>

          <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-[#171923] p-4">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#8B5CF6]" />
            <div>
              <p className="text-sm font-bold text-white">Direct Email</p>
              <p className="mt-1 text-xs text-[#9295A5]">
                support@angelofkbm.store — include your Order ID for faster
                routing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid: FAQ Left + Ticket Form Right */}
      <div className="mt-12 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 className="font-display text-2xl font-bold text-white">
            Frequently Asked Questions
          </h2>
          <div className="mt-5 space-y-3">
            {FAQS.map((item, idx) => {
              const open = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#11131B]"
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
                        "h-4 w-4 shrink-0 text-[#9295A5] transition",
                        open && "rotate-180 text-[#8B5CF6]"
                      )}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-white/[0.05] px-5 py-4 text-xs leading-relaxed text-[#B4B7C7]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-white">
              Submit a Support Ticket
            </h2>
            <p className="mt-1.5 text-xs text-[#9295A5]">
              Tickets are logged to our support system and forwarded to our
              Discord staff webhook when configured.
            </p>

            {createdTicket ? (
              <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  Ticket Created: {createdTicket}
                </h3>
                <p className="mt-1.5 text-xs text-[#D6D8E4]">
                  Keep your ticket ID handy. You can track replies in your User
                  Dashboard or continue directly in Discord.
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCreatedTicket(null)}
                    className="rounded-xl border border-white/10 bg-[#171923] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Open Another Ticket
                  </button>
                  <a
                    href={siteConfig.discordTicketUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Open Discord Ticket
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#D6D8E4]">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#D6D8E4]">
                      Discord Username
                    </label>
                    <input
                      type="text"
                      value={discordUsername}
                      onChange={(e) => setDiscordUsername(e.target.value)}
                      placeholder="username"
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#D6D8E4]">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
                    >
                      <option>Order &amp; Payment Verification</option>
                      <option>FiveM Installation Support</option>
                      <option>Minecraft Mod / Server Help</option>
                      <option>Roblox Session Scheduling</option>
                      <option>Discord Role / Account Sync</option>
                      <option>General Inquiry</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#D6D8E4]">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as typeof priority)
                      }
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#D6D8E4]">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Order AKBM-20261230-XXXXXX payment verification"
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#D6D8E4]">
                    Message *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Include your Order ID, server framework, or error log details (never share passwords)..."
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#08090D] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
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
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7C3AED] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Submit Ticket
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
