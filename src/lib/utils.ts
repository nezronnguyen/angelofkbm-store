import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(cents: number, isFree?: boolean): string {
  if (isFree || cents <= 0) return "MIỄN PHÍ";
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
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function randomAlphanumeric(length: number): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = randomAlphanumeric(8);
  return `AOBKM-${y}${m}${d}-${rand}`;
}

export function generateTicketNumber(): string {
  const rand = randomAlphanumeric(8);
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
      return "Dịch Vụ Cày Thuê";
    case "DISCORD_STORE":
      return "Discord Store";
    case "SERVICES":
      return "Dịch Vụ Thiết Kế";
    case "DIGITAL":
      return "Sản Phẩm Số";
    default:
      return "Gian Hàng";
  }
}
