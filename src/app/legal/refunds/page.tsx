import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chính Sách Bàn Giao & Hoàn Tiền",
  description:
    "Quy định bàn giao sản phẩm số, tải xuống bản quyền và hoàn tiền tại ANGELOFBKM STUDIO.",
};

export default function RefundsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-8 sm:p-10">
        <h1 className="text-chrome font-display text-3xl font-bold">
          Chính Sách Bàn Giao &amp; Hoàn Tiền
        </h1>
        <p className="mt-2 text-xs text-[#9295A5]">
          Hiệu lực từ: Tháng 12/2026 • ANGELOFBKM STUDIO
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#B4B7C7]">
          <section>
            <h2 className="font-display text-lg font-bold text-white">
              1. Bàn Giao Sản Phẩm Số &amp; Dịch Vụ
            </h2>
            <p className="mt-2">
              Ngay khi giao dịch thanh toán được xác nhận, tệp tải xuống bảo mật
              sẽ mở khóa trong mục Tải Xuống tại Trang Tài Khoản hoặc được bàn
              giao trực tiếp qua Ticket Discord kèm hóa đơn điện tử.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              2. Chính Sách Bảo Hành &amp; Hoàn Tiền
            </h2>
            <p className="mt-2">
              Do đặc thù sản phẩm số và mã nguồn không thể thu hồi sau khi đã
              tải xuống, yêu cầu hoàn tiền sẽ được xem xét trong trường hợp sản
              phẩm phát sinh lỗi kỹ thuật nghiêm trọng mà đội ngũ kỹ thuật không
              thể khắc phục trong vòng 72 giờ kể từ khi mở Ticket hỗ trợ, hoặc
              đơn dịch vụ chưa bắt đầu triển khai.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
