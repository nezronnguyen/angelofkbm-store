import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <span className="rounded-full border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-1 text-xs font-semibold text-[#FDA4AF]">
        404 • Không Tìm Thấy Trang
      </span>
      <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
        Đường dẫn này không tồn tại
      </h1>
      <p className="mt-2 text-sm text-[#9A96A6]">
        Sản phẩm hoặc trang bạn tìm kiếm có thể đã được di chuyển hoặc tạm ẩn.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141118] px-5 py-2.5 text-sm font-semibold text-white hover:border-[#E11D48]/50"
        >
          <ArrowLeft className="h-4 w-4" />
          Về Trang Chủ
        </Link>
        <Link
          href="/store"
          className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Compass className="h-4 w-4" />
          Khám Phá Gian Hàng
        </Link>
      </div>
    </div>
  );
}
