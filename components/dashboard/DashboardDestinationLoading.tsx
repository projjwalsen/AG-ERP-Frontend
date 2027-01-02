import { Skeleton } from "@/components/ui/skeleton";

export function DashboardDestinationLoading() {
  return <main role="status" aria-label="Loading page" className="space-y-5 p-4 sm:p-6">
    <div className="flex items-center justify-between gap-4"><div className="space-y-2"><Skeleton className="h-7 w-56" /><Skeleton className="h-4 w-80 max-w-full" /></div><Skeleton className="h-9 w-28" /></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-24 rounded-lg" />)}</div>
    <Skeleton className="h-16 w-full rounded-lg" />
    <Skeleton className="h-[360px] w-full rounded-lg" />
  </main>;
}
