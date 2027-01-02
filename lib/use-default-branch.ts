"use client";

import * as React from "react";

/**
 * Fills an empty branch field when the user can use exactly one branch.
 * The branch list from the API only holds branches the user may access.
 */
export function useDefaultBranch(
  branches: { id: string }[],
  value: string,
  setValue: (branchId: string) => void
) {
  const only = branches.length === 1 ? branches[0].id : "";
  const latest = React.useRef(setValue);
  React.useEffect(() => {
    latest.current = setValue;
  });
  React.useEffect(() => {
    if (only && !value) latest.current(only);
  }, [only, value]);
}
