import Link from "next/link";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export default function HomePage() {
  const supabaseReady = isSupabaseConfigured();

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-12">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          ITSC Commit · Mini-Project Template
        </p>
        <h1 className="text-3xl font-bold tracking-tight">
          Khung Webapp đã sẵn sàng
        </h1>
        <p className="text-muted-foreground">
          Next.js 15 · TypeScript · Tailwind CSS · shadcn/ui · Supabase · Vercel
        </p>
      </div>

      <div className="rounded-lg border bg-card p-5 text-card-foreground shadow-sm">
        <h2 className="font-semibold">Trạng thái môi trường</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Supabase:{" "}
          <span className="font-medium text-foreground">
            {supabaseReady
              ? "Đã cấu hình biến môi trường (.env.local / Vercel)"
              : "Chưa cấu hình .env.local (đang chạy chế độ khởi đầu an toàn)"}
          </span>
        </p>
      </div>

      <div className="space-y-2 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Các bước tiếp theo cho đội:</p>
        <ol className="list-inside list-decimal space-y-1">
          <li>Thống nhất bài toán, routes và bảng dữ liệu trong <code>docs/design.md</code>.</li>
          <li>Cài thêm component UI bằng <code>npx shadcn@latest add ...</code>.</li>
          <li>Mỗi thành viên nhận Issue, tạo nhánh <code>feature/...</code> và mở PR có review chéo.</li>
        </ol>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/api/health">Kiểm tra API Health</Link>
        </Button>
      </div>
    </main>
  );
}
