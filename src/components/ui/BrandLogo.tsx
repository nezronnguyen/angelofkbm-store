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
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#171923] ring-1 ring-[#8B5CF6]/45 shadow-[0_0_20px_rgba(139,92,246,0.28)]">
        <svg
          width="22"
          height="22"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M16 3L28 9.8V22.2L16 29L4 22.2V9.8L16 3Z"
            stroke="#8B5CF6"
            strokeWidth="2"
            fill="rgba(139,92,246,0.12)"
          />
          <path
            d="M16 8.5L22.5 21.5H18.8L16 15.6L13.2 21.5H9.5L16 8.5Z"
            fill="#FFFFFF"
          />
          <path
            d="M12.5 21.5H19.5L16 24.5L12.5 21.5Z"
            fill="#6366F1"
          />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-sm font-bold tracking-[0.12em] text-white sm:text-[15px]">
            ANGELOFKBM
          </span>
          <span className="mt-0.5 text-[10px] font-semibold tracking-[0.26em] text-[#8B5CF6]">
            STORE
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
