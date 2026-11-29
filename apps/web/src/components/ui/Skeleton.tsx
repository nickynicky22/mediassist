export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`animate-pulse rounded-xl bg-line/60 ${className ?? ""}`} />
  );
}

export function MessageSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="ml-auto w-2/3 space-y-2">
        <Skeleton className="ml-auto h-16 w-full max-w-md" />
      </div>
      <div className="w-full max-w-2xl space-y-3 rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-11/12" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  );
}
