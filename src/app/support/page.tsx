import type { Metadata } from "next";
import { SupportClient } from "@/components/support/SupportClient";

export const metadata: Metadata = {
  title: "Trung Tâm Hỗ Trợ — FAQ, Ticket & Discord 24/7",
  description:
    "Hỗ trợ đơn hàng ANGELOFBKM STUDIO, hướng dẫn cài đặt FiveM & Minecraft, xác thực thanh toán VietQR và mở Ticket Discord.",
};

export default function SupportPage() {
  return <SupportClient />;
}
