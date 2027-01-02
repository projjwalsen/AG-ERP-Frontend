"use client";

import { PageHeader } from "@/components/layout";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { useAppSelector } from "@/app/store/hooks";
import { hasModulePermission } from "@/lib/usePermissions";
import { DistillationPanel } from "./DistillationPanel";

export default function DistillationsPage() {
  const { addToast } = useToast();
  const permissions = useAppSelector((state) => state.auth.permissions);

  return (
    <div className="min-h-screen space-y-4 bg-gray-50">
      <PageHeader title="Distillation" description="Distillation process management" />
      <DistillationPanel
        canWrite={hasModulePermission(permissions, "DISTILLATION", "WRITE")}
        canApprove={hasModulePermission(permissions, "DISTILLATION", "APPROVE")}
        onToast={addToast}
      />
      <ToastContainer />
    </div>
  );
}
