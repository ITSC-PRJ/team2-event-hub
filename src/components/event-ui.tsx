"use client";

import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/navbar";

export function EventMessage({ reason }: { reason: "config" | "request" | "missing" }) {
  const [heading, note] = {
    config: [
      "Chưa kết nối Supabase",
      "Kiểm tra NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY trong .env.local hoặc Vercel, sau đó khởi động lại ứng dụng.",
    ],
    request: ["Không thể tải dữ liệu sự kiện", "Kiểm tra kết nối mạng và cấu hình Supabase rồi thử lại."],
    missing: ["Không tìm thấy sự kiện", "Sự kiện có thể đã bị xóa hoặc bạn chưa được cấp quyền xem."],
  }[reason];
  return (
    <Navbar>
      <section role="alert" className="mx-auto my-12 max-w-lg rounded-2xl border bg-white p-6 text-center">
        <CircleAlert className="mx-auto mb-3 text-amber-600" />
        <h1 className="text-xl font-semibold">{heading}</h1>
        <p className="my-4 break-words text-slate-600">{note}</p>
        {reason === "missing" ? (
          <Button asChild>
            <Link href="/">Về danh sách sự kiện</Link>
          </Button>
        ) : (
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => window.location.reload()}>Thử lại</Button>
            <Button variant="outline" asChild>
              <Link href="/">Sự kiện</Link>
            </Button>
          </div>
        )}
      </section>
    </Navbar>
  );
}
