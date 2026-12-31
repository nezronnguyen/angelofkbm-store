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
  const { siteConfig } = useStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get("error")
      ? "Đăng nhập thất bại. Vui lòng kiểm tra thông tin hoặc cấu hình cơ sở dữ liệu."
      : null
  );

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
          ? "Email hoặc mật khẩu không đúng (hoặc tài khoản đã bị tạm khóa)."
          : "Website chưa kết nối cơ sở dữ liệu PostgreSQL trên Vercel. Vui lòng gắn Neon Postgres trong tab Storage của Vercel để bật đăng nhập."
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
          Đăng Nhập Tài Khoản
        </h1>
        <p className="mt-1.5 text-center text-xs text-[#9A96A6]">
          Quản lý đơn hàng, tải xuống sản phẩm, yêu thích và đồng bộ Discord.
        </p>

        {!siteConfig.databaseConnected && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Chế độ xem trước: chưa kết nối PostgreSQL thật trên Vercel. Hãy
              gắn <strong>Neon Postgres</strong> (<code>DATABASE_URL</code>) và
              chạy <code>npx prisma db push</code> để bật đăng nhập.
            </span>
          </div>
        )}

        {/* Nút Discord OAuth2 */}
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
            Tiếp Tục Với Discord
          </button>
          {!siteConfig.discordOAuthConfigured && (
            <p className="mt-1.5 text-center text-[11px] text-[#9A96A6]">
              Cần điền <code>DISCORD_CLIENT_ID</code> &amp;{" "}
              <code>DISCORD_CLIENT_SECRET</code> để bật đăng nhập Discord.
            </p>
          )}
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-[#9A96A6]">
            hoặc đăng nhập bằng email
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleCredentials} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              Địa chỉ Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@domain.com"
                className="h-11 w-full rounded-xl border border-white/10 bg-[#060609] pl-10 pr-3.5 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#E5E0EC]">
              Mật khẩu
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
            Đăng Nhập
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#9A96A6]">
          Chưa có tài khoản ANGELOFBKM STUDIO?{" "}
          <Link
            href="/auth/signup"
            className="font-semibold text-[#FDA4AF] hover:underline"
          >
            Đăng ký ngay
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
