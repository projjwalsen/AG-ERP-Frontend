"use client";

import { useParams } from "next/navigation";
import { BlendingForm } from "../../new/page";

export default function EditBlendingPage() {
  const params = useParams();
  const raw = params?.id;
  const manufactureId = Array.isArray(raw) ? raw[0] : raw;

  if (!manufactureId || typeof manufactureId !== "string") {
    return null;
  }

  return <BlendingForm manufactureId={manufactureId} />;
}
