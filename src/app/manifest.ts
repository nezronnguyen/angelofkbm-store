import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ANGELOFKBM STORE",
    short_name: "ANGELOFKBM",
    description: "YOUR WORLD. YOUR GAME. YOUR EXPERIENCE.",
    start_url: "/",
    display: "standalone",
    background_color: "#08090D",
    theme_color: "#8B5CF6",
  };
}
