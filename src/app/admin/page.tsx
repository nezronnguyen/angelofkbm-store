import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock, ShieldAlert } from "lucide-react";
import { requireAdminUser } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/prisma";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Panel",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  // Strictly server-side RBAC check — never trusts client state
  if (!isDatabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#8B5CF6]/15 text-[#C4B5FD] ring-1 ring-[#8B5CF6]/40">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-white">
          Admin Console Protected (Database Required)
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#9295A5]">
          Admin routes enforce strict server-side PostgreSQL RBAC authorization.
          Configure <code>DATABASE_URL</code>, run{" "}
          <code>prisma migrate deploy</code>, seed an admin user via{" "}
          <code>ADMIN_SEED_PASSWORD</code>, and sign in to access the console.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/auth/signin?callbackUrl=/admin"
            className="rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Sign In
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-[#171923] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to Storefront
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
          403 — Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-[#9295A5]">
          Your signed-in account does not hold the <code>ADMIN</code> role in
          PostgreSQL.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Go to User Dashboard
        </Link>
      </div>
    );
  }

  return <AdminDashboardClient adminEmail={authResult.user.email} />;
}
