import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return (
    <main
      role="status"
      className="flex min-h-[65vh] items-center justify-center gap-3 text-sm text-slate-600"
    >
      <LoaderCircle className="h-5 w-5 text-violet-600 motion-safe:animate-spin" />
      Đang tải dữ liệu sự kiện…
    </main>
  );
}
