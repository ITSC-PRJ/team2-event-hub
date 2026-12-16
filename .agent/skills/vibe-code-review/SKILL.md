---
name: vibe-code-review
description: Quy trình giúp reviewer (và AI) đọc git diff cho PR Next.js + Supabase, kiểm tra bảo mật RLS/env, TypeScript, 3 trạng thái UI và xác nhận tác giả hiểu code.
---

# Skill: Vibe Code Review (Next.js + Supabase)

Dùng skill này khi bạn được tag làm Reviewer cho một PR của đồng đội (không approve chỉ để đủ thủ tục).

## Bước 1: Đối chiếu Issue & CI
1. Kiểm tra PR có `Closes #...`, bảng kết quả test và CI GitHub Actions (`lint`, `typecheck`, `test`, `build`) đã xanh chưa.
2. Đọc `git diff` xem thay đổi có bám sát tiêu chí nghiệm thu của Issue không.

## Bước 2: Kiểm tra an toàn Next.js & Supabase
- [ ] **Không lộ secret:** Không có `.env.local`, không dùng `SUPABASE_SERVICE_ROLE_KEY` ở phía client, không hardcode URL/key thật.
- [ ] **Đúng ranh giới Server/Client:** Không import `@/lib/supabase/server` vào file `"use client"`.
- [ ] **Khớp `docs/design.md`:** Tên route, kiểu TypeScript và tên cột Supabase khớp với thiết kế chung.
- [ ] **UI & Edge cases:** Đã xử lý empty state, validation lỗi nhập liệu, loading state và không vỡ giao diện mobile.

## Bước 3: Chạy thử & Đặt câu hỏi kiểm tra hiểu code
1. Thử luồng chính và 1 trường hợp lỗi theo mô tả của PR.
2. Nếu tác giả dùng AI viết nhiều, hỏi 3 câu trong comment PR (theo `team-playbook.md`):
   - *Dữ liệu vào ở đâu?*
   - *Đoạn nào xử lý chính?*
   - *Khi người dùng nhập sai hoặc Supabase trả lỗi thì màn hình hiện gì?*
3. Chỉ bấm **Approve** khi mọi tiêu chí đều đạt.
