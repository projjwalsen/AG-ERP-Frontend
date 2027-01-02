"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { DateInput } from "./date-input";
import { densityError } from "@/lib/form-validation";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  error?: string;
  density?: boolean;
  autoFormatDate?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, icon, error, density, autoFormatDate, ...props }, ref) => {
    const fieldError = error || (density ? densityError(props.value) : "");
    const input = React.useRef<HTMLInputElement>(null);
    React.useEffect(() => {
      if (density) input.current?.setCustomValidity(fieldError);
    }, [density, fieldError]);
    const inputClass = cn(
      "flex h-9 w-full border border-gray-200 bg-white px-3 py-2 text-sm",
      "placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500",
      "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-50",
      icon && "pl-10", fieldError && "border-red-500 focus:ring-red-500", className
    );
    if (type === "date") return <DateInput {...props} ref={ref} autoFormatDate={autoFormatDate} error={error} className={cn(inputClass, "pr-8")} />;
    return (
      <div className="relative">
        {icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
            {icon}
          </div>
        )}
        <input
          type={density ? "text" : type}
          inputMode={density ? "decimal" : props.inputMode}
          data-density={density || undefined}
          pattern={density ? "(?:[0-9]+(?:[.][0-9]{0,4})?|[.][0-9]{1,4})" : props.pattern}
          aria-invalid={Boolean(fieldError)}
          className={inputClass}
          ref={(node) => {
            input.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          {...props}
        />
        {fieldError && (
          <p role="alert" className="mt-1 text-xs text-red-500">{fieldError}</p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };
