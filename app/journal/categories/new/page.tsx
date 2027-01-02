"use client";

import * as React from "react";
import { useDefaultBranch } from "@/lib/use-default-branch";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FolderPlus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { PageHeader } from "@/components/layout";
import { journalCategoryApi, journalHeadApi } from "@/app/services/journal.service";
import { branchApi } from "@/app/services/branch.service";
import { getJournalHeadPath, JournalHead } from "@/app/types/journal";
import { Branch } from "@/app/types/branch";
import { useAppSelector } from "@/app/store/hooks";
import { setJournalCategoryBranchId } from "@/lib/journal-category-branch";
import { defaultAssignedBranchId, isSingleBranchUser } from "@/lib/branch-access";

export default function NewJournalCategoryPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const { user } = useAppSelector((state) => state.auth);
  const isSingleBranch = isSingleBranchUser(user);
  const [name, setName] = React.useState("");
  const [journalHeadId, setJournalHeadId] = React.useState("");
  const [branchId, setBranchId] = React.useState(defaultAssignedBranchId(user));
  const [isTdsApplicable, setIsTdsApplicable] = React.useState<"" | "yes" | "no">("");
  const [isTcsApplicable, setIsTcsApplicable] = React.useState<"" | "yes" | "no">("");
  const [heads, setHeads] = React.useState<JournalHead[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  useDefaultBranch(branches, branchId, setBranchId);
  const [loadingHeads, setLoadingHeads] = React.useState(true);
  const [loadingBranches, setLoadingBranches] = React.useState(true);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    journalHeadApi
      .list({ isActive: true })
      .then((response) => {
        if (response.success) setHeads(response.data?.journalHeads ?? []);
        else addToast(response.message || "Failed to load groups", "error");
      })
      .catch((error: any) => addToast(error?.message || "Failed to load groups", "error"))
      .finally(() => setLoadingHeads(false));

    branchApi
      .getActive()
      .then((response) => {
        if (response.success) setBranches(response.data?.branches ?? []);
        else addToast(response.message || "Failed to load branches", "error");
      })
      .catch((error: any) => addToast(error?.message || "Failed to load branches", "error"))
      .finally(() => setLoadingBranches(false));
  }, [addToast]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      addToast("Ledger name is required", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await journalCategoryApi.create({
        name: trimmedName,
        journalHeadId: journalHeadId || null,
        isTdsApplicable: isTdsApplicable === "" ? null : isTdsApplicable === "yes",
        isTcsApplicable: isTcsApplicable === "" ? null : isTcsApplicable === "yes",
        branchId: branchId || null,
      });
      if (!response.success) {
        addToast(response.message || "Failed to create ledger", "error");
        return;
      }
      const createdId = response.data?.category?.id;
      if (createdId) setJournalCategoryBranchId(createdId, branchId);
      addToast("Ledger created successfully", "success");
      router.push("/ledger/creation");
    } catch (error: any) {
      addToast(error?.message || "Failed to create ledger", "error");
    } finally {
      setLoading(false);
    }
  };

  const branchOptions: DataSelectOption[] = [
    { value: "", label: "All branches" },
    ...branches.map((branch) => ({
      value: branch.id,
      label: branch.name,
      description: branch.code,
    })),
  ];

  const headOptions: DataSelectOption[] = [...heads]
    .sort((a, b) => {
      const level = (a.headType === "SUBHEAD" ? 1 : 0) - (b.headType === "SUBHEAD" ? 1 : 0);
      if (level !== 0) return level;
      return getJournalHeadPath(a, heads).localeCompare(getJournalHeadPath(b, heads));
    })
    .map((head) => ({
      value: head.id,
      label: getJournalHeadPath(head, heads),
      description: head.headType === "SUBHEAD" ? "Secondary" : "Primary",
      badge: head.groupType ?? undefined,
    }));

  return (
    <div className="min-h-screen w-full bg-gray-50">
      <div className="p-6">
        <PageHeader
          title="Create Ledger"
          description="Add a ledger and optionally link it to a primary or secondary group"
          breadcrumbs={[
            { label: "Ledger Creation", href: "/ledger/creation" },
            { label: "Create Ledger" },
          ]}
          actions={
            <Link href="/ledger/creation">
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Ledgers
              </Button>
            </Link>
          }
        />

        <form onSubmit={handleSubmit} className="max-w-2xl space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <FolderPlus className="h-4 w-4 text-indigo-600" />
                Ledger Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="ledger-name">Ledger Name *</Label>
                <Input
                  id="ledger-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Staff Dress"
                  required
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ledger-branch">Branch</Label>
                <DataSelect
                  id="ledger-branch"
                  value={branchId}
                  onChange={setBranchId}
                  placeholder={
                    loadingBranches ? "Loading branches..." : "All branches"
                  }
                  options={branchOptions}
                  searchable
                  clearable={!isSingleBranch}
                  disablePortal
                  panelClassName="w-full"
                  disabled={loading || loadingBranches || isSingleBranch}
                />
                <p className="text-xs text-gray-500">
                  Choose a branch to reflect this ledger only for that branch. Leave as All branches to use it everywhere.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ledger-group">Group (optional)</Label>
                <DataSelect
                  id="ledger-group"
                  value={journalHeadId}
                  onChange={(value) => setJournalHeadId(value)}
                  placeholder={
                    loadingHeads ? "Loading groups..." : "Select primary or secondary group (optional)"
                  }
                  options={headOptions}
                  searchable
                  clearable
                  disablePortal
                  panelClassName="w-full"
                  disabled={loading || loadingHeads}
                />
                <p className="text-xs text-gray-500">
                  Link to any primary or secondary group. Leave blank to create an unlinked ledger.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="ledger-tds">Is TDS applicable</Label>
                  <select
                    id="ledger-tds"
                    value={isTdsApplicable}
                    onChange={(e) => setIsTdsApplicable(e.target.value as "" | "yes" | "no")}
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                    disabled={loading}
                  >
                    <option value="">Not set</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ledger-tcs">Is TCS applicable</Label>
                  <select
                    id="ledger-tcs"
                    value={isTcsApplicable}
                    onChange={(e) => setIsTcsApplicable(e.target.value as "" | "yes" | "no")}
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                    disabled={loading}
                  >
                    <option value="">Not set</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex justify-end gap-3 pt-5">
              <Link href="/ledger/creation">
                <Button type="button" variant="outline" disabled={loading}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" className="gap-2" loading={loading}>
                <Save className="h-4 w-4" />
                Create Ledger
              </Button>
            </CardContent>
          </Card>
        </form>
      </div>
      <ToastContainer />
    </div>
  );
}
