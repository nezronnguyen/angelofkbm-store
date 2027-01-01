import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Inter } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { getPublicSiteConfig } from "@/lib/data/marketplace";
import { getServerPreferences } from "@/lib/i18n-server";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://angelofkbm-store.vercel.app");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ANGELOFBKM STUDIO — Cửa Hàng Tài Nguyên Game & Dịch Vụ Cao Cấp",
    template: "%s | ANGELOFBKM STUDIO",
  },
  icons: {
    icon: [
      { url: "/branding/logo-rounded.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/branding/logo-rounded.png",
    apple: "/branding/logo-rounded.png",
  },
  description:
    "DREAM • CREATE • GROW. Cửa hàng tài nguyên FiveM (Launcher, Script, Maps/MLO), Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê uy tín hàng đầu của ANGELOFBKM STUDIO.",
  keywords: [
    "ANGELOFBKM STUDIO",
    "ANGELOFBKM STORE",
    "FiveM scripts",
    "FiveM MLO",
    "FiveM Launcher",
    "QBCore",
    "QBOX",
    "ESX",
    "Minecraft modpack",
    "Cày thuê Roblox",
    "Discord Bot",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: siteUrl,
    siteName: "ANGELOFBKM STUDIO",
    title: "ANGELOFBKM STUDIO — DREAM • CREATE • GROW",
    description:
      "Cửa hàng tài nguyên FiveM, Minecraft Modpack, UI Launcher, Discord Bot & Dịch vụ Gaming đồng bộ trực tiếp với Server Discord ANGELOFBKM STUDIO.",
    images: [
      {
        url: "/branding/hero-banner.webp",
        width: 1536,
        height: 864,
        alt: "ANGELOFBKM STUDIO Gaming Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ANGELOFBKM STUDIO — Cửa Hàng Tài Nguyên Game & Dịch Vụ",
    description:
      "FiveM Launcher, Scripts, Maps, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê.",
    images: ["/branding/hero-banner.webp"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [siteConfig, prefs] = await Promise.all([
    getPublicSiteConfig(),
    getServerPreferences(),
  ]);

  return (
    <html
      lang={prefs.locale}
      className={`${inter.variable} ${beVietnamPro.variable} dark`}
    >
      <body className="min-h-screen bg-black text-white antialiased selection:bg-[#E11D48]/40 selection:text-white">
        <StoreProvider
          siteConfig={siteConfig}
          initialLocale={prefs.locale}
          initialCurrency={prefs.currency}
        >
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer siteConfig={siteConfig} />
          </div>
          <CartDrawer />
        </StoreProvider>
      </body>
    </html>
  );
}
