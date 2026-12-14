import { Skeleton } from "@/components/ui/skeleton";

export default function AgentLoading() {
  return (
    <div className="flex-1 space-y-6 overflow-y-auto p-4 md:p-6">
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-3 w-96 max-w-full" />
      </div>

      <Skeleton className="h-10 w-full max-w-3xl" />

      {Array.from({ length: 3 }).map((_, card) => (
        <div
          key={card}
          className="max-w-3xl space-y-4 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-9 w-full" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
