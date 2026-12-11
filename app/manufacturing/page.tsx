"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy /manufacturing (recipes) redirects to blending manufactures list. */
export default function ManufacturingIndexRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/manufacturing/manufactures");
  }, [router]);
  return <div className="min-h-screen bg-gray-50" />;
}
