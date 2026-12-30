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
    searchParams.get("error") ? "Authentication failed. Check your credentials." : null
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
          ? "Invalid email or password (or account suspended)."
          : "PostgreSQL database is not configured yet. Set DATABASE_URL to enable sign-in."
      );
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-7 shadow-2xl sm:p-8">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <h1 className="mt-6 text-center font-display text-2xl font-bold text-white">
          Sign In to Your Vault
        </h1>
        <p className="mt-1.5 text-center text-xs text-[#9295A5]">
          Access your orders, verified downloads, wishlist, and Discord link.
        </p>

        {!siteConfig.databaseConnected && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Database preview mode: configure <code>DATABASE_URL</code> and
              run <code>prisma migrate deploy</code> to activate live user
              authentication.
            </span>
          </div>
        )}

        {/* Discord OAuth2 Button */}
        <div className="mt-6">
          <button
            type="button"
            disabled={!siteConfig.discordOAuthConfigured}
            onClick={() => signIn("discord", { callbackUrl })}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MessageSquare className="h-4 w-4" />
            Continue with Discord
          </button>
          {!siteConfig.discordOAuthConfigured && (
            <p className="mt-1.5 text-center text-[11px] text-[#9295A5]">
              Set <code>DISCORD_CLIENT_ID</code> &amp;{" "}
              <code>DISCORD_CLIENT_SECRET</code> in server environment to enable
              Discord OAuth2.
            </p>
          )}
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-[#9295A5]">
            or sign in with email
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleCredentials} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#D6D8E4]">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9295A5]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="h-11 w-full rounded-xl border border-white/10 bg-[#08090D] pl-10 pr-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#D6D8E4]">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9295A5]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-white/10 bg-[#08090D] pl-10 pr-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] py-3 text-sm font-semibold text-white transition hover:bg-[#7C3AED] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#9295A5]">
          New to ANGELOFKBM STORE?{" "}
          <Link
            href="/auth/signup"
            className="font-semibold text-[#C4B5FD] hover:underline"
          >
            Create an account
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
