/**
 * Kiểu dữ liệu dùng chung cho toàn đội.
 * Cập nhật file này đồng bộ với `supabase/schema.sql` và `docs/design.md`.
 */

export type ItemStatus = "pending" | "approved" | "rejected";

export interface SampleItem {
  id: string;
  title: string;
  status: ItemStatus;
  created_at: string;
}
