import { SkeletonCard } from "@/components/media/MediaRow";
export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6" aria-label="Memuat…">
      <div className="h-8 w-56 animate-pulse rounded bg-white/10" />
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    </main>
  );
}
