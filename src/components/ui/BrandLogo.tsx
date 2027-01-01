import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  asLink?: boolean;
  size?: "sm" | "md" | "lg";
}

export function BrandLogo({
  className,
  compact = false,
  asLink = true,
  size = "md",
}: BrandLogoProps) {
  const iconDims =
    size === "lg"
      ? "h-12 w-12"
      : size === "sm"
        ? "h-8 w-8"
        : "h-10 w-10";

  const inner = (
    <span className={cn("inline-flex items-center gap-3 select-none", className)}>
      <span
        className={cn(
          "relative flex shrink-0 overflow-hidden rounded-full shadow-[0_0_24px_rgba(225,29,72,0.38)] transition duration-300 group-hover:scale-105 group-hover:shadow-[0_0_30px_rgba(255,30,66,0.58)]",
          iconDims
        )}
      >
        <Image
          src="/branding/logo-rounded.png"
          alt="ANGELOFBKM STUDIO Logo"
          fill
          sizes="48px"
          className="object-contain"
          priority
        />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-chrome font-display text-sm font-bold tracking-[0.14em] sm:text-[15px]">
            ANGELOFBKM
          </span>
          <span className="mt-0.5 text-[10px] font-bold tracking-[0.28em] text-white/55 transition-colors group-hover:text-[#FDA4AF]">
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
