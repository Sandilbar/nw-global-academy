import { Card, Skeleton } from "@/components/ui/primitives";

/** Loading placeholder for admin list pages (used by loading.tsx files). */
export function ListSkeleton({ rows = 8, grid = false }: { rows?: number; grid?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Memuat…">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-11 w-36 rounded-full" />
      </div>
      <Card>
        <div className="flex flex-wrap gap-2.5 border-b border-line p-4">
          <Skeleton className="h-10 flex-1 basis-56" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-28 rounded-full" />
        </div>
        {grid ? (
          <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: rows }).map((_, i) => (
              <Skeleton key={i} className="aspect-[4/3] w-full" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-line">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="hidden h-4 w-24 sm:block" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-8 w-16" />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat…">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-72" />
      </div>
      <Card className="space-y-5 p-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </Card>
    </div>
  );
}
