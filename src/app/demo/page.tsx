import { Suspense } from "react";
import { Demo } from "./sample-events";

export default function DemoPage() {
  return (
    <Suspense fallback={<p>Đang mở dữ liệu mẫu…</p>}>
      <Demo />
    </Suspense>
  );
}
