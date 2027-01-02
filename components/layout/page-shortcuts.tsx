"use client";
import { dateRangeError, displayDate, isCalendarDate } from "@/lib/form-validation";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type DateRangeFields = {
  start: HTMLInputElement;
  end: HTMLInputElement;
};

const START_HINT = /\b(start|from|begin)\b/i;
const END_HINT = /\b(end|to|until)\b/i;
const CREATE_LABEL = /^(create|new|add)\b/i;
const SKIP_CREATE_LABEL =
  /^(add item|add product|add material|add asset|add line|add batch|add row|yes,?\s*create)\b/i;

function isFormRoute(pathname: string) {
  return /\/(new|create|edit)(\/|$)/.test(pathname);
}

function isShown(el: HTMLElement) {
  if (el.closest("[data-shortcut-modal]")) return false;
  if (el.closest("[hidden], [data-state='inactive']")) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  return true;
}

function isF2(event: KeyboardEvent) {
  return event.key === "F2" || event.key === "f2" || event.code === "F2";
}

function controlText(el: HTMLElement) {
  return (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
}

function findCreateControl(): HTMLElement | null {
  const tagged = document.querySelector<HTMLElement>("[data-shortcut='create']");
  if (tagged && isShown(tagged) && !(tagged as HTMLButtonElement).disabled) return tagged;

  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>("a, button, [role='button']")
  ).filter((el) => {
    if (!isShown(el)) return false;
    if (el.closest("[role='dialog']")) return false;
    if (el instanceof HTMLButtonElement && el.disabled) return false;
    if (el.getAttribute("type") === "submit") return false;
    if (el.closest("table")) return false;
    const text = controlText(el);
    if (!text || SKIP_CREATE_LABEL.test(text)) return false;
    return CREATE_LABEL.test(text);
  });

  candidates.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return candidates[0] ?? null;
}

function activateControl(el: HTMLElement) {
  const anchor = el.closest("a");
  if (anchor && anchor !== el) {
    anchor.click();
    return;
  }
  el.click();
}

function fieldCaption(input: HTMLInputElement) {
  const direct =
    input.getAttribute("aria-label") ||
    input.getAttribute("title") ||
    input.getAttribute("placeholder") ||
    input.name ||
    "";
  if (direct.trim()) return direct.trim();

  let node: HTMLElement | null = input.parentElement;
  for (let depth = 0; depth < 4 && node; depth += 1) {
    const label = node.querySelector(":scope > label");
    if (label?.textContent?.trim()) return label.textContent.trim();
    const previous = node.previousElementSibling;
    if (previous?.tagName === "LABEL" && previous.textContent?.trim()) {
      return previous.textContent.trim();
    }
    node = node.parentElement;
  }
  return "";
}

function dateInputs() {
  return Array.from(document.querySelectorAll<HTMLInputElement>("input[data-calendar-date]")).filter((input) =>
    isShown(input)
  );
}

function markedDateRange(inputs: HTMLInputElement[]): DateRangeFields | null {
  const start = inputs.find((input) => input.dataset.dateRange === "start");
  const end = inputs.find((input) => input.dataset.dateRange === "end");
  if (start && end) return { start, end };
  return null;
}

function hasRangeMarker(start: HTMLInputElement, end: HTMLInputElement) {
  const startCaption = fieldCaption(start);
  const endCaption = fieldCaption(end);
  if (START_HINT.test(startCaption) && END_HINT.test(endCaption)) return true;

  const startWrap = start.parentElement;
  const endWrap = end.parentElement;
  if (!startWrap || !endWrap) return false;
  const between = startWrap.nextElementSibling;
  if (between && endWrap.previousElementSibling === between && /^to$/i.test(between.textContent?.trim() || "")) {
    return true;
  }
  const parent = startWrap.parentElement;
  if (parent && parent === endWrap.parentElement) {
    const text = parent.textContent || "";
    if (/\bto\b/i.test(text) && START_HINT.test(startCaption + " " + endCaption) === false) {
      const siblings = Array.from(parent.querySelectorAll("input[data-calendar-date]"));
      if (siblings.length === 2) return true;
    }
  }
  return false;
}

function findDateRange(): DateRangeFields | null {
  const inputs = dateInputs();
  const marked = markedDateRange(inputs);
  if (marked) return marked;
  for (let i = 0; i < inputs.length - 1; i += 1) {
    const start = inputs[i];
    const end = inputs[i + 1];
    if (hasRangeMarker(start, end)) return { start, end };
  }
  return null;
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, input.dataset.calendarDate ? displayDate(value) : value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

const nextTick = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0));

async function applyDateValues(fields: DateRangeFields, start: string, end: string) {
  const startMax = fields.start.getAttribute("max");
  const endMin = fields.end.getAttribute("min");
  fields.start.removeAttribute("max");
  fields.end.removeAttribute("min");
  // Pages that keep both dates in one state object (e.g. `{ ...values, startDate }`)
  // would lose the first change if both events fired before React re-renders, so
  // let the page commit one date before setting the other. When moving the period
  // forward past the current end date, set the end first so the range stays valid.
  const endFirst = Boolean(start && fields.end.dataset.dateValue && start > fields.end.dataset.dateValue);
  if (endFirst) {
    setNativeInputValue(fields.end, end);
    await nextTick();
    setNativeInputValue(fields.start, start);
  } else {
    setNativeInputValue(fields.start, start);
    await nextTick();
    setNativeInputValue(fields.end, end);
  }
  await nextTick();
  if (startMax && fields.start.isConnected) fields.start.setAttribute("max", startMax);
  if (endMin && fields.end.isConnected) fields.end.setAttribute("min", endMin);
}

function findApplyButton(start: HTMLInputElement, end: HTMLInputElement) {
  let node: HTMLElement | null = start.parentElement;
  while (node && !node.contains(end)) node = node.parentElement;
  const root = node ?? document.body;
  return Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find((button) => {
    if (!isShown(button) || button.disabled) return false;
    return /^apply\b/i.test(controlText(button));
  }) ?? null;
}

function formatDisplayDate(value: string) {
  if (!value) return "—";
  if (!isCalendarDate(value)) return value;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function PageShortcuts() {
  const pathname = usePathname();
  const pathnameRef = React.useRef(pathname);
  const rangeRef = React.useRef<DateRangeFields | null>(null);
  const openRef = React.useRef(false);
  const lastF2Ref = React.useRef(0);
  const [open, setOpen] = React.useState(false);
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [error, setError] = React.useState("");

  pathnameRef.current = pathname;
  openRef.current = open;

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || !isF2(event)) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;

      const now = Date.now();
      if (now - lastF2Ref.current < 400) return;

      event.preventDefault();
      event.stopPropagation();

      if (event.altKey) {
        if (isFormRoute(pathnameRef.current)) return;
        const createControl = findCreateControl();
        if (!createControl) return;
        lastF2Ref.current = now;
        activateControl(createControl);
        return;
      }

      if (openRef.current) return;
      const range = findDateRange();
      if (!range) return;
      lastF2Ref.current = now;
      rangeRef.current = range;
      setStartDate(range.start.dataset.dateValue || "");
      setEndDate(range.end.dataset.dateValue || "");
      setError("");
      setOpen(true);
    };

    document.addEventListener("keydown", onKey, true);
    document.addEventListener("keyup", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("keyup", onKey, true);
    };
  }, []);

  const applyRange = async () => {
    if (dateRangeError(startDate, endDate)) {
      setError(dateRangeError(startDate, endDate));
      return;
    }
    const stored = rangeRef.current;
    const range = stored?.start.isConnected ? stored : findDateRange();
    if (!range) {
      setOpen(false);
      return;
    }
    setOpen(false);
    await applyDateValues(range, startDate, endDate);
    window.setTimeout(() => {
      const latest = range.start.isConnected ? range : findDateRange();
      if (!latest) return;
      findApplyButton(latest.start, latest.end)?.click();
    }, 80);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        data-shortcut-modal=""
        className="z-[200] max-w-3xl gap-6 p-8"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl">Date range</DialogTitle>
          <DialogDescription className="text-base">
            Change the dates, then apply them to this page. Press Esc to close.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-gray-200 bg-gray-50 px-6 py-5 text-center">
          <p className="text-sm font-medium uppercase tracking-wide text-gray-500">Selected period</p>
          <p className="mt-2 text-3xl font-semibold text-gray-900">
            {formatDisplayDate(startDate)}
            <span className="mx-3 text-gray-400">to</span>
            {formatDisplayDate(endDate)}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <label className="space-y-2">
            <span className="block text-sm font-medium text-gray-700">Start date</span>
            <Input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => {
                setStartDate(event.target.value);
                setError("");
              }}
              className="h-16 px-4 text-2xl"
            />
          </label>
          <label className="space-y-2">
            <span className="block text-sm font-medium text-gray-700">End date</span>
            <Input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value);
                setError("");
              }}
              className="h-16 px-4 text-2xl"
            />
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" className="h-11 px-6 text-base" onClick={() => setOpen(false)}>
            Close
          </Button>
          <Button type="button" className="h-11 px-6 text-base" onClick={applyRange}>
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
