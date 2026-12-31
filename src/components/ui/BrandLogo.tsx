import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  asLink?: boolean;
}

export function BrandLogo({
  className,
  compact = false,
  asLink = true,
}: BrandLogoProps) {
  const inner = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="relative flex h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-[#0E0C12] ring-1 ring-[#E11D48]/55 shadow-[0_0_22px_rgba(225,29,72,0.4)] transition duration-300 group-hover:scale-105 group-hover:ring-[#FF1E42] group-hover:shadow-[0_0_28px_rgba(255,30,66,0.6)]">
        <Image
          src="/branding/logo.png"
          alt="ANGELOFBKM STUDIO Logo"
          fill
          sizes="36px"
          className="object-cover"
          priority
        />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-chrome font-display text-sm font-bold tracking-[0.13em] sm:text-[15px]">
            ANGELOFBKM
          </span>
          <span className="mt-0.5 text-[10px] font-bold tracking-[0.28em] text-[#FF1E42] drop-shadow-[0_0_10px_rgba(255,30,66,0.55)]">
            STUDIO
          </span>
        </span>
      )}
    </span>
  );

  if (!asLink) return inner;
  return (
    <Link href="/" className="group focus:outline-none">
      {inner}
    </Link>
  );
}
