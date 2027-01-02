"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/app/services/api";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";

/** A number of records and what they add up to. */
export interface KpiTotal {
  count: number;
  amount: number;
}

type KpiFilters = Record<string, string | undefined>;

/**
 * Loads the totals for a list page. Pass the list's own filters so the cards
 * describe the same records. Previous figures stay visible while reloading.
 */
export function useKpis<T>(
  path: string,
  filters: KpiFilters = {},
  { enabled = true, refreshKey }: { enabled?: boolean; refreshKey?: unknown } = {}
) {
  const [data, setData] = React.useState<T | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);

  const query = new URLSearchParams(
    Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1]))
  ).toString();

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    // Wait for typing in the search box to pause.
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiFetch<T>(query ? `${path}?${query}` : path);
        if (cancelled) return;
        setData(response.data ?? null);
        setFailed(!response.data);
      } catch {
        if (cancelled) return;
        setData(null);
        setFailed(true);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [path, query, enabled, refreshKey, attempt]);

  const retry = React.useCallback(() => {
    setFailed(false);
    setAttempt((value) => value + 1);
  }, []);

  return { data, failed, retry };
}

/** ₹12,34,567 → ₹12.35 L. Large figures stay readable in a narrow card. */
export function compactCurrency(amount: number) {
  const size = Math.abs(amount);
  const short = (value: number, unit: string) =>
    `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${unit}`;
  if (size >= 1e7) return short(amount / 1e7, "Cr");
  if (size >= 1e5) return short(amount / 1e5, "L");
  return formatCurrency(amount);
}

const TONES = {
  gray: "text-gray-600 bg-gray-100",
  green: "text-green-600 bg-green-50",
  blue: "text-blue-600 bg-blue-50",
  amber: "text-amber-600 bg-amber-50",
  red: "text-rose-600 bg-rose-50",
  violet: "text-violet-600 bg-violet-50",
};

export interface KpiItem {
  title: string;
  icon: React.ElementType;
  tone?: keyof typeof TONES;
  /** Money, shown short with the full amount on hover. */
  amount?: number;
  /** Any other value. Used when `amount` is not given. */
  value?: string | number;
  hint?: string;
  href?: string;
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
}

export function KpiCards({ items, className }: { items: KpiItem[]; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6", className)}>
      {items.map((item) => (
        <KpiCard key={item.title} item={item} />
      ))}
    </div>
  );
}

function KpiCard({ item }: { item: KpiItem }) {
  const Icon = item.icon;
  const isMoney = item.amount !== undefined;
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-gray-500">{item.title}</p>
        <span className={cn("shrink-0 rounded-lg p-1.5", TONES[item.tone ?? "gray"])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      {item.failed ? (
        <button
          type="button"
          onClick={item.onRetry}
          className="mt-2 inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900"
        >
          <RefreshCw className="h-3 w-3" /> Could not load. Retry
        </button>
      ) : item.loading ? (
        <div className="mt-2 space-y-2" role="status" aria-label={`Loading ${item.title}`}>
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-3 w-20" />
        </div>
      ) : (
        <>
          <p
            className="mt-1 text-lg font-bold tabular-nums text-gray-900"
            title={isMoney ? formatCurrency(item.amount!) : undefined}
          >
            {isMoney ? compactCurrency(item.amount!) : item.value}
          </p>
          {item.hint && <p className="mt-0.5 text-xs text-gray-500">{item.hint}</p>}
        </>
      )}
    </>
  );
  const box = "block rounded-lg border border-gray-200 bg-white p-4";
  return item.href && !item.failed ? (
    <Link href={item.href} className={cn(box, "transition-colors hover:border-green-400")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export const countLabel = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;
