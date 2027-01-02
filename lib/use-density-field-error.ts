"use client";
import * as React from "react";

/** Keep a backend field error beside the submitted value until the user corrects it. */
export function useDensityFieldError(value: unknown) {
  const [failure, setFailure] = React.useState<{ value: unknown; message: string } | null>(null);
  return {
    error: failure && Object.is(failure.value, value) ? failure.message : "",
    report(source: unknown) {
      const message = source instanceof Error ? source.message : typeof source === "string" ? source : "";
      if (/density/i.test(message)) setFailure({ value, message });
    },
  };
}
