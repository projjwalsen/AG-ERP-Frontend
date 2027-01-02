"use client";

import * as React from "react";
import { Calendar } from "lucide-react";
import { DATE_ERROR, displayDate, formatDateEntry, isCalendarDate, parseDateText } from "@/lib/form-validation";
import type { InputProps } from "./input";

export const DateInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ value, onChange, onBlur, error, className, min, max, autoFormatDate = false, ...props }, ref) => {
    const [touched, setTouched] = React.useState(false);
    const id = React.useId();
    const calendar = React.useRef<HTMLInputElement>(null);
    const input = React.useRef<HTMLInputElement>(null);
    const caretFrame = React.useRef<number | null>(null);
    const text = String(value ?? "");
    const invalid = Boolean(text && !isCalendarDate(text));
    const boundsError = isCalendarDate(text) &&
      ((typeof min === "string" && isCalendarDate(min) && text < min) ||
       (typeof max === "string" && isCalendarDate(max) && text > max));
    const message = error || ((touched && invalid) || boundsError ? DATE_ERROR : "");
    React.useEffect(() => {
      input.current?.setCustomValidity(invalid || boundsError ? DATE_ERROR : "");
    }, [invalid, boundsError]);

    const change = (event: React.ChangeEvent<HTMLInputElement>, next: string) => {
      // Preserve the actual input node for react-hook-form and native form validity.
      const original = event.target.value;
      const start = event.target.selectionStart;
      const end = event.target.selectionEnd;
      try {
        event.target.value = next;
        onChange?.(event);
      } finally {
        event.target.value = original;
        if (start !== null && end !== null) event.target.setSelectionRange(start, end);
      }
    };

    const changeText = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (caretFrame.current !== null) cancelAnimationFrame(caretFrame.current);
      caretFrame.current = null;
      const raw = event.target.value;
      const caret = event.target.selectionStart ?? raw.length;
      const formatted = autoFormatDate ? formatDateEntry(raw) : raw;
      change(event, formatted === "" ? "" : parseDateText(formatted) ?? formatted);
      if (formatted !== raw) {
        const digitsBefore = raw.slice(0, caret).replace(/\D/g, "").length;
        let position = 0;
        let seen = 0;
        while (position < formatted.length && seen < digitsBefore) {
          if (/\d/.test(formatted[position])) seen++;
          position++;
        }
        event.target.value = formatted;
        event.target.setSelectionRange(position, position);
        caretFrame.current = requestAnimationFrame(() => {
          caretFrame.current = null;
          if (input.current && document.activeElement === input.current) input.current.setSelectionRange(position, position);
        });
      }
    };

    return (
      <div className="relative">
        <div className="relative">
          <input {...props} ref={(node) => {
            input.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }} type="text" inputMode="numeric"
            data-calendar-date="true" data-date-value={text}
            value={displayDate(text)} placeholder={props.placeholder || "DD/MM/YYYY"}
            aria-invalid={Boolean(message)} aria-describedby={message ? id : undefined}
            className={className}
            onChange={changeText}
            onBlur={(event) => { setTouched(true); onBlur?.(event); }}
            onInvalid={() => setTouched(true)}
          />
          <button type="button" aria-label="Open calendar" disabled={props.disabled || props.readOnly}
            className="absolute right-2 top-2.5 text-gray-400"
            onClick={() => calendar.current?.showPicker()}><Calendar className="h-4 w-4" /></button>
          <input ref={calendar} type="date" tabIndex={-1} aria-hidden="true"
            className="absolute bottom-0 right-0 h-0 w-0 opacity-0" disabled={props.disabled || props.readOnly}
            min={min} max={max} value={isCalendarDate(text) ? text : ""}
            onChange={(event) => { if (event.target.value === "" || isCalendarDate(event.target.value)) change(event, event.target.value); }} />
        </div>
        {message && <p id={id} role="alert" className="mt-1 text-xs text-red-500">{message}</p>}
      </div>
    );
  }
);
DateInput.displayName = "DateInput";
