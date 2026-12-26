import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
export function coverUrl(cover: string) {
  if (!cover) return "";
  return `/api/image?url=${encodeURIComponent(cover)}`;
}
export function detailHref(provider: string, slug: string) {
  if (provider === "anime") return `/anime/${slug}`;
  if (provider === "komik") return `/komik/${slug}`;
  return `/drama/${provider}/${slug}`;
}
export function watchHref(provider: string, slug: string, episode = 1) {
  return `/watch/${provider}/${slug}/${episode}`;
}
