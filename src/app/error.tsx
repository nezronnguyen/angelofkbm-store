"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400 ring-1 ring-red-500/30">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="mt-5 font-display text-2xl font-bold text-white">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-[#9295A5]">
        An unexpected error interrupted this page. Try reloading or return to
        the marketplace home.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7C3AED]"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
        <Link
          href="/"
          className="rounded-xl border border-white/10 bg-[#171923] px-4 py-2.5 text-sm font-semibold text-white hover:border-[#8B5CF6]/50"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
