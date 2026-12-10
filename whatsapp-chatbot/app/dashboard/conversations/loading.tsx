import { Skeleton } from "@/components/ui/skeleton";

export default function ConversationsLoading() {
  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Lista */}
      <div className="w-full md:w-80 lg:w-84 shrink-0 h-full border-r border-border bg-card/30 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-6" />
        </div>
        <Skeleton className="h-8 w-full" />
        <div className="flex gap-1">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-6 w-14 rounded-md" />
          ))}
        </div>
        <div className="space-y-1 pt-1">
          {Array.from({ length: 9 }).map((_, index) => (
            <div key={index} className="flex gap-2.5 px-1 py-2.5">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-2.5 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Chat */}
      <div className="hidden md:flex flex-1 flex-col min-w-0">
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
          <Skeleton className="h-5 w-5 rounded-md" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-2.5 w-24" />
          </div>
        </div>
        <div className="flex-1 space-y-4 p-4">
          <div className="flex flex-col items-start gap-1.5">
            <Skeleton className="h-12 w-60 rounded-2xl rounded-tl-sm" />
            <Skeleton className="h-2.5 w-14" />
          </div>
          <div className="flex flex-col items-end gap-1.5 ml-auto">
            <Skeleton className="h-14 w-64 rounded-2xl rounded-tr-sm" />
            <Skeleton className="h-2.5 w-16" />
          </div>
          <div className="flex flex-col items-start gap-1.5">
            <Skeleton className="h-10 w-48 rounded-2xl rounded-tl-sm" />
            <Skeleton className="h-2.5 w-12" />
          </div>
        </div>
        <div className="border-t border-border p-3 space-y-2">
          <Skeleton className="h-8 w-32 ml-auto" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>

      {/* Perfil */}
      <div className="hidden lg:block w-80 shrink-0 h-full border-l border-border p-3 space-y-3">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-2.5 w-20" />
          </div>
        </div>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
