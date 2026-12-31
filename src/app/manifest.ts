import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ANGELOFBKM STUDIO",
    short_name: "ANGELOFBKM",
    description:
      "DREAM • CREATE • GROW — Cửa hàng tài nguyên FiveM, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê.",
    start_url: "/",
    display: "standalone",
    background_color: "#060609",
    theme_color: "#E11D48",
    icons: [
      {
        src: "/branding/logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
