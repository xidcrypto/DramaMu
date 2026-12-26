"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Clapperboard, Heart, House, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Beranda", icon: House },
  { href: "/drama/for-you", label: "Drama", icon: Clapperboard },
  { href: "/anime", label: "Anime", icon: Sparkles },
  { href: "/komik", label: "Komik", icon: BookOpen },
  { href: "/favorit", label: "Favorit", icon: Heart },
];

export function BottomNav() {
  const path = usePathname();
  if (path?.startsWith("/watch") || path?.startsWith("/admin") || path?.startsWith("/jhody")) return null;
  return (
    <nav aria-label="Navigasi bawah" className="fixed inset-x-3 bottom-3 z-50 pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="glass mx-auto flex max-w-md items-stretch justify-between rounded-[26px] p-1.5 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.85)]">
        {ITEMS.map((it) => {
          const active = it.href === "/" ? path === "/" : path?.startsWith(it.href);
          const Icon = it.icon;
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[52px] min-w-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-[20px] px-2 py-1.5 text-[10px] font-semibold tracking-wide transition-all duration-300",
                active ? "bg-[#e50914] text-white shadow-[0_10px_24px_-10px_rgba(229,9,20,0.9)]" : "text-zinc-400 hover:text-white",
              )}>
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
