"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  AlertCircle,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/components/providers/StoreProvider";

function SignInInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const { siteConfig, t } = useStore();

  const authErrorCode = searchParams.get("error");
  const initialErrorMessage = !authErrorCode
    ? null
    : authErrorCode === "AccountSuspended"
      ? t(
          "Tài khoản của bạn hiện đang bị quản trị viên tạm khóa. Vui lòng liên hệ Admin trên Discord để mở lại.",
          "Your account is currently suspended. Please contact an Admin on Discord."
        )
      : authErrorCode === "DatabaseUnavailable"
        ? t(
            "Website chưa kết nối được cơ sở dữ liệu PostgreSQL. Vui lòng thử lại sau ít phút.",
            "Database connection is temporarily unavailable. Please try again shortly."
          )
        : authErrorCode === "OAuthAccountNotLinked"
          ? t(
              "Email Discord này đã tồn tại trên hệ thống. Vui lòng đăng nhập bằng Email/Mật khẩu trước rồi liên kết Discord.",
              "This Discord email is already registered. Sign in with Email/Password first, then link Discord."
            )
          : authErrorCode === "AccessDenied"
            ? t(
                "Bạn đã hủy cấp quyền đăng nhập trên Discord hoặc phiên đăng nhập bị từ chối. Vui lòng bấm Đăng nhập Discord lại.",
                "Discord login was cancelled or denied. Please try signing in again."
              )
            : t(
                `Đăng nhập thất bại (${authErrorCode}). Vui lòng thử lại.`,
                `Sign-in failed (${authErrorCode}). Please try again.`
              );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialErrorMessage);

  async function handleCredentials(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl,
    });

    setLoading(false);
    if (res?.error) {
      setError(
        siteConfig.databaseConnected
          ? t(
              "Email hoặc mật khẩu không đúng (hoặc tài khoản đã bị tạm khóa).",
              "Invalid email or password (or account suspended)."
            )
          : t(
              "Website chưa kết nối cơ sở dữ liệu PostgreSQL trên Vercel.",
              "PostgreSQL database is not connected yet."
            )
      );
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-7 shadow-2xl sm:p-8">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <h1 className="text-chrome mt-6 text-center font-display text-2xl font-bold">
          {t("Đăng Nhập Tài Khoản", "Sign In")}
        </h1>
        <p className="mt-1.5 text-center text-xs text-[#9A96A6]">
          {t(
            "Quản lý đơn hàng, tải xuống sản phẩm, yêu thích và đồng bộ Discord.",
            "Manage orders, verified downloads, wishlist, and Discord role sync."
          )}
        </p>

        {!siteConfig.databaseConnected && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t(
                "Chế độ xem trước: chưa kết nối PostgreSQL thật trên Vercel.",
                "Preview mode: PostgreSQL database is not connected yet."
              )}
            </span>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            disabled={
              !siteConfig.discordOAuthConfigured || !siteConfig.databaseConnected
            }
            onClick={() => signIn("discord", { callbackUrl })}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MessageSquare className="h-4 w-4" />
            {t("Tiếp Tục Với Discord", "Continue with Discord")}
          </button>
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-[#9A96A6]">
            {t("hoặc đăng nhập bằng email", "or sign in with email")}
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleCredentials} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              {t("Địa chỉ Email", "Email Address")}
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
              {t("Mật khẩu", "Password")}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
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
            {t("Đăng Nhập", "Sign In")}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#9A96A6]">
          {t("Chưa có tài khoản ANGELOFBKM STUDIO?", "New to ANGELOFBKM STUDIO?")}{" "}
          <Link
            href="/auth/signup"
            className="font-semibold text-[#FDA4AF] hover:underline"
          >
            {t("Đăng ký ngay", "Create account")}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <SignInInner />
    </Suspense>
  );
}
