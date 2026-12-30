import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(cents: number, isFree?: boolean): string {
  if (isFree || cents <= 0) return "FREE";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function formatCurrencyExact(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AKBM-${y}${m}${d}-${rand}`;
}

export function generateTicketNumber(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TKT-${rand}`;
}

export function getMarketplaceRoute(marketplace: string): string {
  switch (marketplace) {
    case "FIVEM":
      return "/fivem";
    case "MINECRAFT":
      return "/minecraft";
    case "ROBLOX":
      return "/roblox";
    case "DISCORD_STORE":
      return "/discord-store";
    case "SERVICES":
      return "/services";
    default:
      return "/store";
  }
}

export function getMarketplaceLabel(marketplace: string): string {
  switch (marketplace) {
    case "FIVEM":
      return "FiveM";
    case "MINECRAFT":
      return "Minecraft";
    case "ROBLOX":
      return "Roblox Services";
    case "DISCORD_STORE":
      return "Discord Store";
    case "SERVICES":
      return "Custom Services";
    case "DIGITAL":
      return "Digital Products";
    default:
      return "Marketplace";
  }
}
