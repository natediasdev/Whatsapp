import { Skeleton } from "@/components/ui/skeleton";

export default function WhatsAppLoading() {
  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-4 md:p-6">
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-3 w-96 max-w-full" />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card/40">
        <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="space-y-4 p-4">
          <Skeleton className="h-3 w-full max-w-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-9 w-36" />
          </div>
          <Skeleton className="h-3 w-56" />
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-card/40 p-4">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="h-3 w-full max-w-xl" />
        <Skeleton className="h-9 w-full max-w-xl" />
        <Skeleton className="h-3 w-full max-w-md" />
      </div>
    </div>
  );
}
