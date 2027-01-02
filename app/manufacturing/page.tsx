"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/app/store/hooks";
import { canOpenPage } from "@/lib/modules";

/** /manufacturing opens the first manufacturing page the user has access to. */
export default function ManufacturingIndexRedirect() {
  const router = useRouter();
  const permissions = useAppSelector((state) => state.auth.permissions);
  useEffect(() => {
    router.replace(
      canOpenPage(permissions, "/manufacturing/manufactures")
        ? "/manufacturing/manufactures"
        : "/manufacturing/distillations"
    );
  }, [permissions, router]);
  return <div className="min-h-screen bg-gray-50" />;
}
