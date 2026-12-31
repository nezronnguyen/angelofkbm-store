"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

const SERVICE_OPTIONS = [
  "Thiết Kế Server FiveM",
  "Code Script & Launcher FiveM",
  "UI Launcher & Đồ Họa",
  "Minecraft Modpack & Server",
  "Code Discord Bot",
  "Dịch Vụ Cày Thuê & Khác",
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
          category: `Yêu cầu dịch vụ: ${category}`,
          subject: subject || `Báo giá: ${category}`,
          priority: "MEDIUM",
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể gửi yêu cầu lúc này.");
      } else {
        setTicketNumber(data.ticket.ticketNumber);
        setSubject("");
        setMessage("");
      }
    } catch {
      setError("Lỗi mạng khi gửi yêu cầu báo giá.");
    } finally {
      setSubmitting(false);
    }
  }

  if (ticketNumber) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h3 className="mt-3 font-display text-lg font-bold text-white">
          Đã Ghi Nhận Yêu Cầu ({ticketNumber})
        </h3>
        <p className="mt-1.5 text-xs text-[#E5E0EC]">
          Đội ngũ kỹ thuật ANGELOFBKM STUDIO đã nhận yêu cầu và sẽ phản hồi qua
          email hoặc Discord sớm nhất.
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setTicketNumber(null)}
            className="rounded-xl border border-white/10 bg-[#141118] px-4 py-2 text-xs font-semibold text-white"
          >
            Gửi Yêu Cầu Khác
          </button>
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-crimson-glow rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            Trao Đổi Trên Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-[#E5E0EC]">
            Địa chỉ Email *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@domain.com"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-[#E5E0EC]">
            Tên Discord
          </label>
          <input
            type="text"
            value={discordUsername}
            onChange={(e) => setDiscordUsername(e.target.value)}
            placeholder="vd: angel_dev"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-[#E5E0EC]">
            Loại dịch vụ *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
          >
            {SERVICE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#E5E0EC]">
            Tiêu đề dự án *
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="vd: Làm Launcher FiveM + UI riêng"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-[#E5E0EC]">
          Mô tả chi tiết yêu cầu, Framework &amp; Ngân sách dự kiến *
        </label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mô tả tính năng bạn cần, framework (QBOX/ESX/Paper/Fabric/Discord), thời gian hoàn thành..."
          className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#060609] p-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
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
            Mở Ticket trực tiếp trên Discord →
          </a>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        Gửi Yêu Cầu Báo Giá
      </button>
    </form>
  );
}
