import { Skeleton } from "@/components/ui/skeleton";

const COLUMNS = 5;

export default function CrmLoading() {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="shrink-0 space-y-3 p-4 pb-3 md:p-6 md:pb-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-72" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-28" />
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-x-auto px-4 pb-6 md:px-6">
        <div className="flex h-full min-w-max gap-3">
          {Array.from({ length: COLUMNS }).map((_, columnIndex) => (
            <div
              key={columnIndex}
              className="flex h-full w-72 shrink-0 flex-col rounded-xl border border-border bg-card/40"
            >
              <div className="shrink-0 space-y-1.5 border-b border-border/60 px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-4" />
                </div>
                <Skeleton className="h-2.5 w-28" />
              </div>
              <div className="flex-1 space-y-2 p-2">
                {Array.from({ length: columnIndex === 1 ? 3 : 2 }).map(
                  (_, cardIndex) => (
                    <div
                      key={cardIndex}
                      className="space-y-2.5 rounded-lg border border-border bg-background/80 p-3"
                    >
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-2.5 w-1/2" />
                      <Skeleton className="h-4 w-24" />
                      <div className="flex justify-between border-t border-border/60 pt-2">
                        <Skeleton className="h-2.5 w-20" />
                        <Skeleton className="h-2.5 w-8" />
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
