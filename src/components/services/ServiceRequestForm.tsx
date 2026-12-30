"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

const SERVICE_OPTIONS = [
  "FiveM Server Development",
  "FiveM Custom Scripts",
  "Minecraft Server Setup",
  "Minecraft Mod Development",
  "Roblox Gaming Services",
  "Custom Development",
];

export function ServiceRequestForm() {
  const { siteConfig } = useStore();
  const [email, setEmail] = useState("");
  const [discordUsername, setDiscordUsername] = useState("");
  const [category, setCategory] = useState(SERVICE_OPTIONS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);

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
          category: `Service Inquiry: ${category}`,
          subject: subject || `${category} Project Brief`,
          priority: "MEDIUM",
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit your inquiry.");
      } else {
        setTicketNumber(data.ticket.ticketNumber);
        setSubject("");
        setMessage("");
      }
    } catch {
      setError("Network error while submitting inquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  if (ticketNumber) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h3 className="mt-3 font-display text-lg font-bold text-white">
          Commission Inquiry Logged ({ticketNumber})
        </h3>
        <p className="mt-1.5 text-xs text-[#D6D8E4]">
          Our engineering lead has received your brief and will follow up via
          email or Discord.
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setTicketNumber(null)}
            className="rounded-xl border border-white/10 bg-[#171923] px-4 py-2 text-xs font-semibold text-white"
          >
            Submit Another Brief
          </button>
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white"
          >
            Continue in Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
            placeholder="e.g. player_dev"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-[#D6D8E4]">
            Service Type *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
          >
            {SERVICE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#D6D8E4]">
            Project Title *
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Custom QBOX Heist + NUI"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-[#D6D8E4]">
          Requirements, Framework &amp; Target Timeline *
        </label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your server framework (QBOX/ESX/Paper/Fabric), core features, references, and budget range..."
          className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#08090D] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          {error}{" "}
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            Open a Discord Commission Ticket directly →
          </a>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7C3AED] disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        Request Custom Quote
      </button>
    </form>
  );
}
