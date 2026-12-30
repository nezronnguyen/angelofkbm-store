import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <span className="rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1 text-xs font-semibold text-[#C4B5FD]">
        404 • Route Not Found
      </span>
      <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
        This vault corridor doesn&apos;t exist
      </h1>
      <p className="mt-2 text-sm text-[#9295A5]">
        The product or page you requested may have moved or been archived.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171923] px-5 py-2.5 text-sm font-semibold text-white hover:border-[#8B5CF6]/50"
        >
          <ArrowLeft className="h-4 w-4" />
          Return Home
        </Link>
        <Link
          href="/store"
          className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7C3AED]"
        >
          <Compass className="h-4 w-4" />
          Explore Marketplace
        </Link>
      </div>
    </div>
  );
}
