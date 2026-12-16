---
name: issue-to-pr
description: Quy trình chuẩn để thành viên và AI thực hiện một Issue Next.js + Supabase từ lúc nhận việc, vibe code trong phạm vi cho phép, chạy typecheck/lint/build đến khi mở PR.
---

# Skill: Issue to PR (Next.js + Supabase)

Dùng skill này mỗi khi bắt đầu một Issue tính năng (`feature/...`) hoặc sửa lỗi (`fix/...`).

## Bước 1: Đọc ngữ cảnh & kiểm tra nhánh
1. Đọc kỹ **tiêu chí nghiệm thu** trong Issue đang nhận.
2. Đọc `docs/design.md` và `src/types/database.ts` để dùng đúng tên route, tên bảng/cột Supabase và component `shadcn/ui`.
3. Đảm bảo đang ở nhánh riêng tạo từ `main` mới nhất:
   - Tính năng: `feature/<ten-tinh-nang>`
   - Sửa lỗi: `fix/<ten-loi>`

## Bước 2: Vibe Code đúng phạm vi
1. Chỉ sửa các file cần thiết cho Issue. Nếu cần đổi `supabase/schema.sql`, `src/types/database.ts` hoặc cài thêm package, **thống nhất với đội trước**.
2. Dùng đúng Supabase client:
   - Client Component (`"use client"`): `@/lib/supabase/client`
   - Server Component / Route Handler: `@/lib/supabase/server`
3. Không hardcode secret/API key; kiểm tra `isSupabaseConfigured()` nếu cần fallback khi thiếu `.env.local`.
4. Nếu thêm component UI, ưu tiên `npx shadcn@latest add ...` thay vì tự viết lại từ đầu.

## Bước 3: Tự kiểm tra (Bắt buộc trước khi mở PR)
1. Kiểm tra trên trình duyệt (`npm run dev`) đủ 3 trạng thái:
   - [ ] **Thành công (Happy path):** Luồng của Issue chạy đúng, dữ liệu lưu/đọc đúng.
   - [ ] **Dữ liệu sai / thiếu:** Bỏ trống hoặc nhập sai → không crash, hiện thông báo lỗi rõ ràng.
   - [ ] **Dữ liệu trống / Mobile:** Thu nhỏ trình duyệt (~375px) không cuộn ngang, empty state rõ ràng.
2. Chạy đủ 4 lệnh kiểm tra từ thư mục gốc:
   ```powershell
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

## Bước 4: Chuẩn bị nội dung mở PR
Cung cấp cho tác giả:
1. Tóm tắt thay đổi và `Closes #<số-issue>`.
2. Kết quả chạy 4 lệnh trên + bảng kiểm tra thủ công để dán vào `.github/PULL_REQUEST_TEMPLATE.md`.
3. Giải thích ngắn gọn 3 câu hỏi cho tác giả:
   - **Dữ liệu vào ở đâu?**
   - **Đoạn nào xử lý (Client/Server/Supabase)?**
   - **Khi sai/lỗi thì người dùng thấy gì?**
