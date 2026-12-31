import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chính Sách Bảo Mật",
  description:
    "Cách ANGELOFBKM STUDIO bảo vệ thông tin tài khoản, Discord OAuth2 và lịch sử đơn hàng.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-8 sm:p-10">
        <h1 className="text-chrome font-display text-3xl font-bold">
          Chính Sách Bảo Mật
        </h1>
        <p className="mt-2 text-xs text-[#9295A5]">
          Hiệu lực từ: Tháng 12/2026 • ANGELOFBKM STUDIO
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#B4B7C7]">
          <section>
            <h2 className="font-display text-lg font-bold text-white">
              1. Dữ Liệu Chúng Tôi Thu Thập
            </h2>
            <p className="mt-2">
              Hệ thống chỉ lưu trữ những thông tin tối thiểu cần thiết để bàn
              giao đơn hàng và hỗ trợ bảo hành: địa chỉ email, tên hiển thị, ID
              / tên tài khoản / ảnh đại diện Discord (khi bạn liên kết OAuth2),
              lịch sử đơn hàng và nội dung Ticket hỗ trợ.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              2. Mã Hóa &amp; An Toàn Tài Khoản
            </h2>
            <p className="mt-2">
              Mật khẩu đăng nhập website được băm muối (salted bcrypt) trước khi
              lưu vào cơ sở dữ liệu. Hệ thống không lưu thông tin thẻ ngân hàng
              nhạy cảm và tuân thủ nghiêm ngặt quy trình phân quyền quản trị.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              3. Liên Kết Tài Khoản Discord
            </h2>
            <p className="mt-2">
              Khi bạn đăng nhập bằng Discord OAuth2, hệ thống chỉ xin quyền{" "}
              <code>identify</code> và <code>email</code> để nhận diện tài khoản
              và tự động đồng bộ Role Khách Hàng VIP trên Server Discord
              ANGELOFBKM STUDIO.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
