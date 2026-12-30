import type { Metadata } from "next";
import { SupportClient } from "@/components/support/SupportClient";

export const metadata: Metadata = {
  title: "Support — FAQ, Tickets & Discord Help",
  description:
    "Get help with ANGELOFKBM STORE orders, FiveM & Minecraft installations, payment verification, and Discord ticket support.",
};

export default function SupportPage() {
  return <SupportClient />;
}
