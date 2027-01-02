"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { DashboardDailyTrendPoint, DashboardMonthlyTrendPoint } from "@/app/types/dashboard";

type DashboardTrendCardProps = {
  title: "Revenue" | "Purchases" | "Sales";
  points: DashboardMonthlyTrendPoint[];
  dailyPoints?: DashboardDailyTrendPoint[];
  granularity?: "DAY" | "MONTH";
  total: number;
  color: string;
  gradient: string;
  href?: string;
};

function monthLabel(value: string, includeYear = false) {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  const label = new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(Date.UTC(year, month - 1, 1)));
  return includeYear ? `${label} '${String(year).slice(-2)}` : label;
}

function dayLabel(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "2-digit", month: "short" })
    .format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

function fullDayLabel(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })
    .format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

function shortCurrency(value: number) {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(0)}k`;
  return `₹${Math.round(value)}`;
}

export function DashboardTrendCard({ title, points, dailyPoints = [], granularity = "MONTH", total, color, gradient, href }: DashboardTrendCardProps) {
  const chartId = `dashboard-trend-${title.toLowerCase()}`;
  const chartPoints = granularity === "DAY"
    ? dailyPoints.map((point) => ({ label: point.date, amount: point.amount }))
    : points.map((point) => ({ label: point.month, amount: point.amount }));
  const card = (
    <Card className="min-w-0 overflow-hidden border border-slate-200/80 bg-white shadow-sm">
      <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-1 pt-3">
        <CardTitle className="text-sm font-semibold text-slate-800">{title} Overview</CardTitle>
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      </CardHeader>
      <CardContent className="px-2 pb-3 pt-1">
        <div className="h-40" aria-label={`${title} ${granularity === "DAY" ? "daily" : "monthly"} trend`}>
          {chartPoints.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">No data for this period</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartPoints} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={chartId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={gradient} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={gradient} stopOpacity={0.015} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tickFormatter={(value) => granularity === "DAY" ? dayLabel(String(value)) : monthLabel(String(value), points[0]?.month.slice(0, 4) !== points[points.length - 1]?.month.slice(0, 4))} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} minTickGap={10} />
                <YAxis width={54} tickFormatter={shortCurrency} tick={{ fontSize: 10, fill: "#334155" }} axisLine={false} tickLine={false} tickCount={3} />
                <Tooltip
                  labelFormatter={(label) => {
                    if (granularity === "DAY") return fullDayLabel(String(label));
                    const [year, month] = String(label).split("-").map(Number);
                    return year && month ? new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1))) : String(label);
                  }}
                  formatter={(value) => [formatCurrency(Number(value)), title]}
                  contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0", boxShadow: "0 8px 24px rgba(15,23,42,.08)", fontSize: 12 }}
                />
                <Area type="monotone" dataKey="amount" stroke={color} strokeWidth={2.5} fill={`url(#${chartId})`} dot={false} activeDot={{ r: 4, fill: color, stroke: "white", strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="mt-1 border-t border-slate-100 px-2 pt-2 text-left">
          <p className="text-lg font-bold leading-6 text-gray-900">{formatCurrency(total)}</p>
        </div>
      </CardContent>
    </Card>
  );
  return href ? <Link href={href} prefetch={false} aria-label={`View ${title.toLowerCase()} register`} className="block min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">{card}</Link> : card;
}
