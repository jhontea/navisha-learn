// ============================================================
// Navisha Learn — Loading Skeletons
// ============================================================

interface SkeletonProps { className?: string }

const base = "animate-pulse rounded-lg bg-muted";

export function Skeleton({ className = "" }: SkeletonProps) {
  return <div className={`${base} ${className}`} />;
}

export function SkeletonCard({ className = "" }: SkeletonProps) {
  return (
    <div className={`rounded-2xl border border-border bg-surface p-5 ${className}`}>
      <Skeleton className="h-5 w-1/2 mb-4" />
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-3/4 mb-2" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  );
}

export function SkeletonChapterList({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => <SkeletonCard key={i} />)}
    </div>
  );
}

export function SkeletonChapterReader() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6">
      <Skeleton className="h-8 w-3/4 mb-6" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="mt-8 h-6 w-1/2 mb-4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="mt-6 h-32 w-full rounded-xl" />
    </div>
  );
}

export function SkeletonQuiz() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <Skeleton className="mx-auto mb-8 h-8 w-2/3" />
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <div className="space-y-3">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
      <Skeleton className="mt-6 h-11 w-36 rounded-xl" />
    </div>
  );
}
