import { NextResponse } from "next/server";

export async function parseJsonBody(
  request: Request
): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

export function dbErrorResponse(error: unknown, fallbackMessage: string) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  if (code === "P1001" || code === "P1002" || code === "P1003") {
    return NextResponse.json(
      {
        error:
          "Không thể kết nối tới cơ sở dữ liệu PostgreSQL. Vui lòng kiểm tra DATABASE_URL trên Vercel.",
        code: "DATABASE_UNREACHABLE",
      },
      { status: 503 }
    );
  }

  if (code === "P2021" || code === "P2022") {
    return NextResponse.json(
      {
        error:
          "Bảng cơ sở dữ liệu chưa được khởi tạo. Vui lòng chạy `npx prisma db push` và `npm run db:seed`.",
        code: "DATABASE_SCHEMA_MISSING",
      },
      { status: 503 }
    );
  }

  if (code === "P2002") {
    return NextResponse.json(
      { error: "Dữ liệu bị trùng lặp (đã tồn tại trong hệ thống)." },
      { status: 409 }
    );
  }

  if (code === "P2025") {
    return NextResponse.json(
      { error: "Không tìm thấy bản ghi cần xử lý." },
      { status: 404 }
    );
  }

  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
