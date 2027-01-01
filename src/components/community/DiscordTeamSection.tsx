"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Copy,
  Crown,
  MessageSquare,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import type {
  DiscordGuildStats,
  DiscordTeamMember,
} from "@/lib/discord/studio";

interface DiscordTeamSectionProps {
  members: DiscordTeamMember[];
  guildStats: DiscordGuildStats;
  discordInviteUrl: string;
}

export function DiscordTeamSection({
  members,
  guildStats,
  discordInviteUrl,
}: DiscordTeamSectionProps) {
  const { notify, t } = useStore();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function copyHandle(member: DiscordTeamMember) {
    const handle = `@${member.username}`;
    navigator.clipboard?.writeText(handle).catch(() => {});
    setCopiedId(member.id);
    notify(
      t(`Đã sao chép ${handle}`, `Copied ${handle}`),
      "info"
    );
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <section className="mx-auto mt-20 max-w-[1400px] px-4 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#08080C] p-6 sm:p-9 lg:p-10">
        {/* Điểm nhấn nền đỏ Tworst Studio */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#E11D48]/14 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-[#DC2626]/10 blur-[110px]"
        />

        {/* Đầu mục + Trạng thái live Server Discord */}
        <div className="relative flex flex-wrap items-end justify-between gap-5 border-b border-white/[0.07] pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/40 bg-[#E11D48]/12 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#FDA4AF]">
              <Sparkles className="h-3.5 w-3.5 text-[#FF1E42]" />
              {t("Đồng Bộ Trực Tiếp Role Discord", "Live Discord Role Roster")}
            </span>
            <h2 className="text-chrome mt-3 font-display text-2xl font-bold sm:text-3xl">
              {t(
                "Đội Ngũ Quản Trị & Staff Chính Thức",
                "Official Admin & Staff Team"
              )}
            </h2>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#9A96A6] sm:text-sm">
              {t(
                "Danh sách tự động đồng bộ trực tiếp từ quyền Admin & Staff trên Server Discord ANGELOFBKM STUDIO — xác minh chính chủ, chống giả mạo 100%.",
                "Automatically synced live from Discord Admin & Staff roles on ANGELOFBKM STUDIO — verified official staff, zero impersonation."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {guildStats.connected && (
              <div className="inline-flex items-center gap-3 rounded-xl border border-white/10 bg-[#14111B] px-3.5 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                  {guildStats.onlineCount} Online
                </span>
                <span className="h-3.5 w-px bg-white/10" />
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#D6D2E0]">
                  <Users className="h-3.5 w-3.5 text-[#FDA4AF]" />
                  {guildStats.memberCount} {t("Thành viên", "Members")}
                </span>
              </div>
            )}
            <a
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-crimson-glow inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t("Liên Hệ Discord", "Contact on Discord")}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Lưới thẻ thành viên Admin & Staff */}
        {members.length > 0 ? (
          <div className="relative mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {members.map((member, idx) => {
              const accent = member.highestRoleColor || (member.isAdmin ? "#FF5255" : "#FFEEA8");
              return (
                <motion.div
                  key={member.id}
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: false, amount: 0.1 }}
                  transition={{
                    duration: 0.4,
                    delay: Math.min(idx * 0.06, 0.25),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="vault-card group relative overflow-hidden rounded-2xl p-5"
                >
                  {/* Dải màu top theo đúng màu Role Discord */}
                  <div
                    aria-hidden="true"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                    }}
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-80"
                  />

                  <div className="flex items-center gap-3.5">
                    {/* Avatar Discord thật (hỗ trợ cả GIF động Nitro) */}
                    <div className="relative shrink-0">
                      <div
                        style={{
                          boxShadow: `0 0 22px -4px ${accent}99`,
                          borderColor: `${accent}88`,
                        }}
                        className="relative h-14 w-14 overflow-hidden rounded-2xl border-2 bg-[#09080D] transition duration-300 group-hover:scale-105"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={member.avatarUrl}
                          alt={member.displayName}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span
                        style={{ backgroundColor: accent }}
                        title={member.highestRoleName}
                        className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[#060609] ring-2 ring-[#141118]"
                      >
                        {member.isAdmin ? (
                          <Crown className="h-3 w-3" />
                        ) : (
                          <Shield className="h-3 w-3" />
                        )}
                      </span>
                    </div>

                    {/* Tên hiển thị + @username Discord */}
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-sm font-bold text-white">
                        {member.displayName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => copyHandle(member)}
                        title={t("Nhấn để sao chép username", "Click to copy username")}
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 text-xs font-medium text-[#9A96A6] transition hover:text-[#FDA4AF]"
                      >
                        <span className="truncate">@{member.username}</span>
                        {copiedId === member.id ? (
                          <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 shrink-0 opacity-60" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Danh sách huy hiệu Role Discord với màu thật */}
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3.5">
                    {member.roles.map((role) => (
                      <span
                        key={role.id}
                        style={{
                          color: role.colorHex,
                          borderColor: `${role.colorHex}45`,
                          backgroundColor: `${role.colorHex}14`,
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wide"
                      >
                        <span
                          style={{ backgroundColor: role.colorHex }}
                          className="h-1.5 w-1.5 rounded-full"
                        />
                        {role.name}
                      </span>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="relative mt-6 rounded-2xl border border-white/[0.07] bg-[#14111B] p-6 text-center text-xs text-[#9A96A6]">
            {t(
              "Đang đồng bộ danh sách Admin & Staff từ Server Discord ANGELOFBKM STUDIO...",
              "Syncing official Admin & Staff roster from ANGELOFBKM STUDIO Discord..."
            )}
          </div>
        )}
      </div>
    </section>
  );
}
