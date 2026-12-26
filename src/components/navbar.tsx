"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Layers, LayoutGrid, PanelLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";

type NavbarProps = {
  title?: string;
  menu?: ReactNode;
  notificationBell?: ReactNode; // #6 mounts NotificationBell here.
  children: ReactNode;
};

export function Navbar({ title, menu, notificationBell, children }: NavbarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1280px)");
    const close = () => drawer.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  const navigation = (
    <nav
      aria-label="Điều hướng"
      className="min-h-full bg-gradient-to-b from-[#7550ca] to-[#432c90] p-3 text-white"
    >
      <div className="mb-6 mt-1 flex items-center justify-between px-2">
        <Link className="flex items-center gap-2 text-xl font-bold tracking-tight" href="/">
          <Layers className="rounded-lg bg-white/20 p-1.5" size={33} /> EventFlow
        </Link>
        <button className="p-1 xl:hidden" aria-label="Đóng menu" onClick={() => drawer.current?.close()}>
          <X size={18} />
        </button>
      </div>
      <Link
        href="/"
        className={cn(
          "flex items-center gap-3 rounded-lg p-3 font-semibold",
          !title ? "bg-white text-violet-700" : "hover:bg-white/10",
        )}
      >
        <LayoutGrid size={16} /> Sự kiện
      </Link>
      {menu}
    </nav>
  );

  return (
    <div className={cn("min-h-screen bg-[#f5f6fb] text-sm text-[#192343]", !collapsed && "xl:pl-56")}>
      {!collapsed && (
        <aside className="fixed inset-y-0 left-0 hidden w-56 overflow-y-auto xl:block">
          {navigation}
        </aside>
      )}
      <dialog
        ref={drawer}
        aria-label="Danh mục"
        className="m-0 h-dvh max-h-none w-64 text-sm backdrop:bg-slate-950/40 xl:hidden"
        onClick={(e) => {
          if (e.target === drawer.current || (e.target as Element).closest("a,button"))
            drawer.current?.close();
        }}
      >
        {navigation}
      </dialog>
      <header className="border-b bg-white">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-2 px-3 sm:px-6">
          <button
            className="rounded-lg p-2 hover:bg-slate-100"
            aria-label="Ẩn hoặc hiện danh mục"
            onClick={() =>
              window.matchMedia("(min-width: 1280px)").matches
                ? setCollapsed((v) => !v)
                : drawer.current?.showModal()
            }
          >
            <PanelLeft size={17} />
          </button>
          <Link href="/" className="shrink-0 text-slate-600 hover:text-violet-700">
            {title ? "Sự kiện" : "ITSC"}
          </Link>
          <ChevronRight size={14} className="shrink-0 text-slate-400" />
          <span className="truncate font-semibold">{title || "Sự kiện"}</span>
          <div className="ml-auto flex shrink-0 items-center gap-2">{notificationBell}</div>
        </div>
      </header>
      <main className="mx-auto max-w-[1680px] px-3 pb-12 pt-5 sm:px-6 sm:pt-7">{children}</main>
    </div>
  );
}
