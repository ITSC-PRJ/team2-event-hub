# AGENTS.md — Hướng dẫn cho AI Coding Assistant

File này định nghĩa ngữ cảnh, kiến trúc và quy tắc bắt buộc cho AI agent khi vibe code trong repo của đội (cuộc thi **ITSC Commit**).

## 1. Ngữ cảnh & Tech Stack cố định
- **Framework:** Next.js 15 (App Router, thư mục `src/app/`), TypeScript (`strict: true`).
- **UI:** Tailwind CSS + `shadcn/ui` (`src/components/ui/`, dùng `cn()` từ `@/lib/utils`) + icon `lucide-react`.
- **Backend / Database:** Supabase (`@supabase/supabase-js` & `@supabase/ssr`).
  - Browser / Client Component (`"use client"`): dùng `createClient()` từ `@/lib/supabase/client`.
  - Server Component / Route Handler: dùng `await createClient()` từ `@/lib/supabase/server`.
- **Hosting:** Vercel.

## 2. Quy tắc bắt buộc (Không được vi phạm)
1. **Giữ phạm vi theo 1 Issue:** Chỉ sửa các file liên quan trực tiếp đến Issue hiện tại. Không refactor diện rộng phần việc của đồng đội khi chưa thống nhất.
2. **Bảo mật Supabase & Secret:**
   - **Tuyệt đối không** dùng hoặc expose `SUPABASE_SERVICE_ROLE_KEY` ở phía client hoặc commit vào code/git. Chỉ dùng `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Mọi bảng trong `supabase/schema.sql` phải cân nhắc **Row Level Security (RLS)** phù hợp với phạm vi đề.
   - Không hardcode secret/mật khẩu; giữ app không crash nếu `.env.local` chưa cấu hình (dùng `isSupabaseConfigured()`).
3. **Không tự ý mở rộng ngoài đề:** Không tự thêm hệ thống Auth phức tạp hoặc dịch vụ trả phí nếu `docs/design.md` và mentor chưa duyệt.
4. **Quy ước Next.js App Router:**
   - Mặc định ưu tiên Server Components; chỉ thêm `"use client"` khi component cần state, event handler hoặc browser API.
   - Dùng path alias `@/*` (trỏ tới `./src/*`), không dùng đường dẫn tương đối `../../../` dài dòng.
   - Không tự cài thêm UI library khác (MUI, AntD...) khi đã dùng `shadcn/ui`.
5. **Quy ước Git:** Không hướng dẫn push thẳng `main`. Nhánh: `feature/<ten>` hoặc `fix/<ten>`. Commit: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.

## 3. Quy trình AI phải làm khi nhận 1 nhiệm vụ
1. **Đọc ngữ cảnh trước khi code:** Đọc `docs/design.md` (tên route, schema bảng Supabase, kiểu dữ liệu, UI tokens) và `src/types/database.ts`.
2. **Đọc Skill tương ứng** trong `.agent/skills/`:
   - Làm tính năng / sửa lỗi → `.agent/skills/issue-to-pr/SKILL.md`.
   - Review PR đồng đội → `.agent/skills/vibe-code-review/SKILL.md`.
   - Chuẩn bị demo / deploy Vercel → `.agent/skills/demo-readiness/SKILL.md`.
3. **Kiểm tra đủ 3 trạng thái UI:** Thành công (Happy path), Lỗi / nhập thiếu (Validation & Error state), Trống / Mobile (Empty state & Responsive 375px).
4. **Chạy lệnh xác nhận trước khi kết thúc:**
   - `npm run typecheck`
   - `npm run lint`
   - `npm test`
   - `npm run build`
5. **Tóm tắt cho tác giả để mở PR:** Liệt kê file đã sửa, kết quả lệnh kiểm tra và giải thích ngắn gọn 3 ý: *Dữ liệu vào ở đâu? Đoạn nào xử lý? Khi lỗi thì người dùng thấy gì?*
