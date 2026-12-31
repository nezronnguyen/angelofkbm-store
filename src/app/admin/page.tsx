import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, ShieldAlert } from "lucide-react";
import { requireAdminUser } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/prisma";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Quản Trị Hệ Thống",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const dbReady = await checkDatabaseConnection();

  if (!dbReady) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E11D48]/15 text-[#FDA4AF] ring-1 ring-[#E11D48]/40">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-white">
          Trang Quản Trị Yêu Cầu Kết Nối PostgreSQL
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#9A96A6]">
          Trang Quản Trị sử dụng phân quyền bảo mật trực tiếp từ PostgreSQL.
          Vui lòng gắn cơ sở dữ liệu <strong>Neon / Vercel Postgres</strong>{" "}
          (biến <code>DATABASE_URL</code> thật trên Vercel), sau đó chạy{" "}
          <code>npx prisma db push</code> và <code>npm run db:seed</code> để
          kích hoạt tài khoản Admin.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/auth/signin?callbackUrl=/admin"
            className="btn-crimson-glow rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          >
            Đăng Nhập
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-[#141118] px-5 py-2.5 text-sm font-semibold text-white hover:border-[#E11D48]/50"
          >
            Về Trang Chủ
          </Link>
        </div>
      </div>
    );
  }

  const authResult = await requireAdminUser();

  if (authResult.status === 401) {
    redirect("/auth/signin?callbackUrl=/admin");
  }

  if (!authResult.ok || !authResult.user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400 ring-1 ring-red-500/35">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-white">
          403 — Chỉ Dành Cho Quản Trị Viên
        </h1>
        <p className="mt-2 text-sm text-[#9A96A6]">
          Tài khoản bạn đang đăng nhập hiện không có quyền{" "}
          <code>ADMIN</code> trong hệ thống.
        </p>
        <Link
          href="/dashboard"
          className="btn-crimson-glow mt-6 inline-flex rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        >
          Về Trang Tài Khoản
        </Link>
      </div>
    );
  }

  return <AdminDashboardClient adminEmail={authResult.user.email} />;
}
