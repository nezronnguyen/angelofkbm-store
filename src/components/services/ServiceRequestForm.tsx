"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

export function ServiceRequestForm() {
  const { siteConfig, locale, t } = useStore();
  const serviceOptions =
    locale === "vi"
      ? [
          "Thiết Kế Server FiveM",
          "Code Script & Launcher FiveM",
          "UI Launcher & Đồ Họa",
          "Minecraft Modpack & Server",
          "Code Discord Bot",
          "Dịch Vụ Cày Thuê & Khác",
        ]
      : [
          "Custom FiveM Server Build",
          "FiveM Script & Launcher",
          "Launcher UI & Branding",
          "Minecraft Modpack & Server",
          "Custom Discord Bot",
          "Boosting & Other Services",
        ];

  const [email, setEmail] = useState("");
  const [discordUsername, setDiscordUsername] = useState("");
  const [category, setCategory] = useState(serviceOptions[0]);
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
          category: `Service Request: ${category}`,
          subject: subject || `Quote: ${category}`,
          priority: "MEDIUM",
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            t("Không thể gửi yêu cầu lúc này.", "Unable to submit request.")
        );
      } else {
        setTicketNumber(data.ticket.ticketNumber);
        setSubject("");
        setMessage("");
      }
    } catch {
      setError(
        t("Lỗi mạng khi gửi yêu cầu báo giá.", "Network error submitting quote request.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (ticketNumber) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.07] p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h3 className="mt-3 font-display text-lg font-bold text-white">
          {t("Đã Ghi Nhận Yêu Cầu", "Quote Request Received")} ({ticketNumber})
        </h3>
        <p className="mt-1.5 text-xs text-[#E5E0EC]">
          {t(
            "Đội ngũ kỹ thuật ANGELOFBKM STUDIO đã nhận yêu cầu và sẽ phản hồi qua email hoặc Discord sớm nhất.",
            "Our ANGELOFBKM STUDIO engineers received your brief and will reply shortly via email or Discord."
          )}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setTicketNumber(null)}
            className="rounded-xl border border-white/10 bg-[#141118] px-4 py-2 text-xs font-semibold text-white"
          >
            {t("Gửi Yêu Cầu Khác", "New Request")}
          </button>
          <a
            href={siteConfig.discordTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-crimson-glow rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            {t("Trao Đổi Trên Discord", "Chat on Discord")}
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
            placeholder="angel_dev"
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-[#E5E0EC]">
            {t("Loại dịch vụ *", "Service Type *")}
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white focus:border-[#E11D48] focus:outline-none"
          >
            {serviceOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-[#E5E0EC]">
            {t("Tiêu đề dự án *", "Project Title *")}
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t(
              "vd: Làm Launcher FiveM + UI riêng",
              "e.g. Custom FiveM Launcher + UI"
            )}
            className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-[#E5E0EC]">
          {t(
            "Mô tả chi tiết yêu cầu, Framework & Ngân sách dự kiến *",
            "Project Scope, Framework & Target Budget *"
          )}
        </label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t(
            "Mô tả tính năng bạn cần, framework (QBOX/ESX/Paper/Fabric/Discord), thời gian hoàn thành...",
            "Describe features, framework (QBOX/ESX/Paper/Fabric/Discord), and timeline..."
          )}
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
            {t("Mở Ticket trực tiếp trên Discord →", "Open Discord Ticket →")}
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
        {t("Gửi Yêu Cầu Báo Giá", "Request Quote")}
      </button>
    </form>
  );
}
