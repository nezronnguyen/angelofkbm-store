import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { getPublicSiteConfig } from "@/lib/data/marketplace";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "https://angelofkbm-store.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ANGELOFKBM STORE — Premium Gaming Marketplace",
    template: "%s | ANGELOFKBM STORE",
  },
  description:
    "YOUR WORLD. YOUR GAME. YOUR EXPERIENCE. Premium FiveM scripts & MLOs, Minecraft modpacks & server setups, zero-password Roblox co-op services, Discord exclusives, and custom game development.",
  keywords: [
    "ANGELOFKBM STORE",
    "FiveM scripts",
    "FiveM MLO",
    "QBCore",
    "QBOX",
    "ESX",
    "Minecraft modpacks",
    "Minecraft server setup",
    "Roblox services",
    "Discord Store",
    "gaming marketplace",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "ANGELOFKBM STORE",
    title: "ANGELOFKBM STORE — YOUR WORLD. YOUR GAME. YOUR EXPERIENCE.",
    description:
      "Multi-category gaming marketplace for FiveM resources, Minecraft mods & setups, safe Roblox co-op services, Discord Store drops, and bespoke development.",
    images: [
      {
        url: "/branding/hero-banner.jpg",
        width: 1600,
        height: 900,
        alt: "ANGELOFKBM STORE Gaming Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ANGELOFKBM STORE — Premium Gaming Marketplace",
    description:
      "FiveM, Minecraft, Roblox Services, Discord Store & Custom Gaming Development.",
    images: ["/branding/hero-banner.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#08090D",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const siteConfig = await getPublicSiteConfig();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} dark`}
    >
      <body className="min-h-screen bg-[#08090D] text-white antialiased selection:bg-[#8B5CF6]/40 selection:text-white">
        <StoreProvider siteConfig={siteConfig}>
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
