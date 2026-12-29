import { createBrowserClient } from "@supabase/ssr";

function hasRealSupabaseConfig(url?: string, anonKey?: string): boolean {
  if (!url || !anonKey || /^(your[-_ ]|replace[-_ ]|change[-_ ]|changeme|example)/i.test(anonKey)) return false;
  try {
    const parsed = new URL(url);
    const placeholderHost = /^(your-project-id|your-project|project-ref|example)(\.supabase\.co)?$/i;
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !!parsed.hostname &&
      !placeholderHost.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/** Kiểm tra xem biến môi trường Supabase đã được cấu hình hay chưa. */
export function isSupabaseConfigured(): boolean {
  return hasRealSupabaseConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/** Tạo Supabase client dùng trong Client Components ("use client"). */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || !hasRealSupabaseConfig(url, anonKey)) {
    throw new Error(
      "Hãy cấu hình NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY bằng giá trị thật từ Supabase Dashboard trong .env.local."
    );
  }

  return createBrowserClient(url, anonKey);
}
