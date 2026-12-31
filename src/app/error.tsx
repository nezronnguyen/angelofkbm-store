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
        Đã xảy ra lỗi không mong muốn
      </h1>
      <p className="mt-2 text-sm text-[#9A96A6]">
        Có sự cố tạm thời khi tải trang này. Vui lòng thử tải lại hoặc quay về
        trang chủ ANGELOFBKM STUDIO.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Thử Lại
        </button>
        <Link
          href="/"
          className="rounded-xl border border-white/10 bg-[#141118] px-4 py-2.5 text-sm font-semibold text-white hover:border-[#E11D48]/50"
        >
          Về Trang Chủ
        </Link>
      </div>
    </div>
  );
}
