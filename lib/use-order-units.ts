"use client";

import * as React from "react";
import { unitApi } from "@/app/services/unit.service";
import { orderUnitOptions } from "@/lib/order-units";

/** Units for an order line. The built-in ones work even when the master cannot be loaded. */
export function useOrderUnits(onError: (message: string, type: "error") => void) {
  const [options, setOptions] = React.useState(() => orderUnitOptions([]));

  React.useEffect(() => {
    let cancelled = false;
    unitApi
      .getAll()
      .then((response) => {
        if (!response.success) throw new Error(response.message);
        if (!cancelled) setOptions(orderUnitOptions(response.data?.units ?? []));
      })
      .catch((error: unknown) => {
        if (!cancelled) onError(error instanceof Error ? error.message : "Failed to load units", "error");
      });
    return () => {
      cancelled = true;
    };
  }, [onError]);

  return options;
}
