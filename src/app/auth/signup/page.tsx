"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Loader2, Lock, Mail, MessageSquare, User } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/components/providers/StoreProvider";

export default function SignUpPage() {
  const router = useRouter();
  const { t } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [discordUsername, setDiscordUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, discordUsername }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            t("Không thể tạo tài khoản lúc này.", "Unable to create account.")
        );
        setLoading(false);
        return;
      }

      const signed = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      setLoading(false);
      if (!signed?.error) {
        router.push("/dashboard");
        router.refresh();
      } else {
        router.push("/auth/signin");
      }
    } catch {
      setError(
        t("Lỗi kết nối khi đăng ký tài khoản.", "Network error during sign-up.")
      );
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-7 shadow-2xl sm:p-8">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <h1 className="text-chrome mt-6 text-center font-display text-2xl font-bold">
          {t("Đăng Ký Tài Khoản", "Create Account")}
        </h1>
        <p className="mt-1.5 text-center text-xs text-[#9A96A6]">
          {t(
            "Theo dõi đơn hàng, tải xuống sản phẩm và liên kết tài khoản Discord.",
            "Track orders, unlock downloads, and link your Discord profile."
          )}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              {t("Tên hiển thị *", "Display Name *")}
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("Tên hoặc biệt danh của bạn", "Your name or handle")}
                className="h-11 w-full rounded-xl border border-white/10 bg-[#060609] pl-10 pr-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              {t("Địa chỉ Email *", "Email Address *")}
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("ban@domain.com", "you@domain.com")}
                className="h-11 w-full rounded-xl border border-white/10 bg-[#060609] pl-10 pr-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              {t("Tên Discord (Không bắt buộc)", "Discord Username (Optional)")}
            </label>
            <div className="relative mt-1.5">
              <MessageSquare className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
              <input
                type="text"
                value={discordUsername}
                onChange={(e) => setDiscordUsername(e.target.value)}
                placeholder="angel_player"
                className="h-11 w-full rounded-xl border border-white/10 bg-[#060609] pl-10 pr-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              {t("Mật khẩu (tối thiểu 8 ký tự) *", "Password (8+ characters) *")}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Tối thiểu 8 ký tự", "At least 8 characters")}
                className="h-11 w-full rounded-xl border border-white/10 bg-[#060609] pl-10 pr-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-crimson-glow flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("Tạo Tài Khoản", "Create Account")}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#9A96A6]">
          {t("Đã có tài khoản?", "Already have an account?")}{" "}
          <Link
            href="/auth/signin"
            className="font-semibold text-[#FDA4AF] hover:underline"
          >
            {t("Đăng nhập ngay", "Sign in")}
          </Link>
        </p>
      </div>
    </div>
  );
}
