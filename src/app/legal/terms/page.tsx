import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Điều Khoản Dịch Vụ",
  description:
    "Điều khoản sử dụng sản phẩm số và dịch vụ tại ANGELOFBKM STUDIO.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-8 sm:p-10">
        <h1 className="text-chrome font-display text-3xl font-bold">
          Điều Khoản Dịch Vụ
        </h1>
        <p className="mt-2 text-xs text-[#9295A5]">
          Hiệu lực từ: Tháng 12/2026 • ANGELOFBKM STUDIO
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#B4B7C7]">
          <section>
            <h2 className="font-display text-lg font-bold text-white">
              1. Bản Quyền &amp; Phạm Vi Sử Dụng Sản Phẩm Số
            </h2>
            <p className="mt-2">
              Mỗi sản phẩm số (FiveM Script, Maps/MLO, Launcher, UI Launcher,
              Minecraft Modpack, Plugin hoặc Discord Bot) được cấp quyền sử dụng
              cho server hoặc cộng đồng của bạn, trừ khi có thỏa thuận đặt code
              độc quyền riêng. Nghiêm cấm hành vi chia sẻ lậu (leak), bán lại
              hoặc phát tán trái phép mã nguồn đã mua.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              2. Quy Trình Xác Thực Thanh Toán
            </h2>
            <p className="mt-2">
              Đơn hàng đặt qua Chuyển Khoản Ngân Hàng (VietQR) hoặc Ticket
              Discord sẽ giữ trạng thái Chờ xác nhận cho tới khi giao dịch được
              đội ngũ ANGELOFBKM STUDIO hoặc hệ thống Webhook đối soát thành
              công. Quyền tải file và Role Khách Hàng chỉ được mở sau khi thanh
              toán đã xác thực.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              3. Quy Tắc An Toàn Khi Dùng Dịch Vụ Cày Thuê
            </h2>
            <p className="mt-2">
              Các gói hỗ trợ cày cấp, săn boss, kéo nhiệm vụ ưu tiên hình thức
              chơi cùng (Co-Op) trực tiếp trong server VIP riêng tư. ANGELOFBKM
              STUDIO cam kết minh bạch quy trình và bảo mật thông tin khách
              hàng, không thu thập trái phép mật khẩu hay cookie ngoài phạm vi
              khách tự nguyện trao đổi trong Ticket chính thức.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              4. Quyền Sở Hữu Thương Hiệu
            </h2>
            <p className="mt-2">
              ANGELOFBKM STUDIO là studio phát triển độc lập, không trực thuộc
              Rockstar Games, Cfx.re, Mojang AB, Roblox Corporation hay Discord
              Inc.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
