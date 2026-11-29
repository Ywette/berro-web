import { formatDate } from "@/lib/content/format-date";

export function RouteDayDivider({ date, className = "" }: { date: string; className?: string }) {
  return (
    <div className={`flex items-center gap-2 py-2 text-xs text-mist ${className}`}>
      <span aria-hidden="true" className="h-px flex-1 bg-current opacity-30" />
      <time dateTime={date}>{formatDate(date)}</time>
      <span aria-hidden="true" className="h-px flex-1 bg-current opacity-30" />
    </div>
  );
}
