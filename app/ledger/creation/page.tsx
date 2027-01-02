"use client";

import * as React from "react";
import { useAppSelector } from "@/app/store/hooks";
import { hasModulePermission } from "@/lib/usePermissions";
import { useDefaultBranch } from "@/lib/use-default-branch";
import { Plus, Search, Edit, Trash2, FolderPlus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { journalCategoryApi, journalHeadApi } from "@/app/services/journal.service";
import { branchApi } from "@/app/services/branch.service";
import {
  JournalCategory,
  JournalHead,
  getJournalHeadPath,
} from "@/app/types/journal";
import { Branch } from "@/app/types/branch";
import {
  getJournalCategoryBranchId,
  removeJournalCategoryBranchId,
  setJournalCategoryBranchId,
} from "@/lib/journal-category-branch";

export default function LedgerCreationPage() {
  const canWrite = hasModulePermission(useAppSelector((state) => state.auth.permissions), "LEDGER_CREATION", "WRITE");
  const { addToast } = useToast();
  const [categories, setCategories] = React.useState<JournalCategory[]>([]);
  const [heads, setHeads] = React.useState<JournalHead[]>([]);
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [categorySearch, setCategorySearch] = React.useState("");
  const [branchFilter, setBranchFilter] = React.useState("");
  useDefaultBranch(branches, branchFilter, setBranchFilter);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<JournalCategory | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editHeadId, setEditHeadId] = React.useState("");
  const [editBranchId, setEditBranchId] = React.useState("");
  const [editIsTds, setEditIsTds] = React.useState<"" | "yes" | "no">("");
  const [editIsTcs, setEditIsTcs] = React.useState<"" | "yes" | "no">("");
  const [saving, setSaving] = React.useState(false);

  const loadCategories = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await journalCategoryApi.list({
        search: categorySearch.trim() || undefined,
        isActive: true,
      });
      if (response.success) {
        setCategories(
          (response.data?.categories ?? []).map((category) => ({
            ...category,
            branchId: category.branchId || getJournalCategoryBranchId(category.id) || null,
          }))
        );
      } else {
        addToast(response.message || "Failed to load ledgers", "error");
      }
    } catch (error: any) {
      addToast(error?.message || "Failed to load ledgers", "error");
    } finally {
      setLoading(false);
    }
  }, [addToast, categorySearch]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCategories();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loadCategories]);

  React.useEffect(() => {
    journalHeadApi
      .list({ isActive: true })
      .then((response) => {
        if (response.success) setHeads(response.data?.journalHeads ?? []);
        else addToast(response.message || "Failed to load groups", "error");
      })
      .catch((error: any) => addToast(error?.message || "Failed to load groups", "error"));
    branchApi
      .getActive()
      .then((response) => {
        if (response.success) setBranches(response.data?.branches ?? []);
      })
      .catch(() => undefined);
  }, [addToast]);

  const openEdit = (category: JournalCategory) => {
    setEditing(category);
    setEditName(category.name);
    setEditHeadId(category.journalHeadId ?? category.journalHead?.id ?? "");
    setEditBranchId(category.branchId || getJournalCategoryBranchId(category.id) || "");
    setEditIsTds(
      category.isTdsApplicable === true ? "yes" : category.isTdsApplicable === false ? "no" : ""
    );
    setEditIsTcs(
      category.isTcsApplicable === true ? "yes" : category.isTcsApplicable === false ? "no" : ""
    );
  };

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = editName.trim();
    if (!name) {
      addToast("Ledger name is required", "error");
      return;
    }

    setSaving(true);
    try {
      const response = await journalCategoryApi.update(editing!.id, {
        name,
        journalHeadId: editHeadId || null,
        isTdsApplicable: editIsTds === "" ? null : editIsTds === "yes",
        isTcsApplicable: editIsTcs === "" ? null : editIsTcs === "yes",
        branchId: editBranchId || null,
      });
      if (!response.success) {
        addToast(response.message || "Failed to update ledger", "error");
        return;
      }
      setJournalCategoryBranchId(editing!.id, editBranchId);
      addToast("Ledger updated successfully", "success");
      setEditing(null);
      await loadCategories();
    } catch (error: any) {
      addToast(error?.message || "Failed to update ledger", "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (category: JournalCategory) => {
    if (
      !window.confirm(
        `Delete ledger "${category.name}"? Journals using it will be unlinked, but their accounting entries will remain.`
      )
    ) {
      return;
    }

    setDeletingId(category.id);
    try {
      const response = await journalCategoryApi.remove(category.id);
      if (!response.success) {
        addToast(response.message || "Failed to delete ledger", "error");
        return;
      }
      removeJournalCategoryBranchId(category.id);
      addToast(response.message || "Ledger deleted successfully", "success");
      await loadCategories();
    } catch (error: any) {
      addToast(error?.message || "Failed to delete ledger", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const availableHeads = React.useMemo(() => {
    if (editing?.journalHead && !heads.some((head) => head.id === editing.journalHead?.id)) {
      return [...heads, editing.journalHead];
    }
    return heads;
  }, [editing, heads]);

  const headOptions: DataSelectOption[] = availableHeads.map((head) => ({
    value: head.id,
    label: getJournalHeadPath(head, availableHeads),
    badge: head.groupType ?? undefined,
  }));

  const yesNoLabel = (value?: boolean | null) =>
    value === true ? "Yes" : value === false ? "No" : "—";

  const branchName = (category: JournalCategory) => {
    const id = category.branchId || getJournalCategoryBranchId(category.id);
    if (!id) return "All branches";
    return branches.find((branch) => branch.id === id)?.name || id;
  };

  const visibleCategories = React.useMemo(() => {
    if (!branchFilter) return categories;
    return categories.filter((category) => {
      const id = category.branchId || getJournalCategoryBranchId(category.id);
      return !id || id === branchFilter;
    });
  }, [categories, branchFilter]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-100 rounded-lg">
            <FolderPlus className="h-5 w-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Ledger Creation</h1>
            <p className="text-gray-500 mt-1">
              Create and manage ledgers linked to groups
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Ledgers</h2>
            <p className="text-sm text-gray-500">Organize journal entries under reusable ledgers</p>
          </div>
{canWrite && (
          <Link href="/journal/categories/new">
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Add Ledger
            </Button>
          </Link>
)}
        </div>

        <div className="flex flex-col md:flex-row gap-3 max-w-3xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={categorySearch}
              onChange={(event) => setCategorySearch(event.target.value)}
              placeholder="Search ledgers or linked groups..."
              className="pl-9"
              aria-label="Search ledgers"
            />
          </div>
          <select
            value={branchFilter}
            onChange={(event) => setBranchFilter(event.target.value)}
            className="h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white md:w-56"
            aria-label="Filter ledgers by branch"
          >
            <option value="">All branches</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </div>

        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 text-sm text-gray-500">Loading ledgers...</div>
            ) : visibleCategories.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-500">No ledgers found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Ledger</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Branch</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Linked Group</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">TDS</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">TCS</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                      <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {visibleCategories.map((category) => (
                      <tr key={category.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{category.name}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{branchName(category)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {category.journalHead?.name || "—"}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {yesNoLabel(category.isTdsApplicable)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {yesNoLabel(category.isTcsApplicable)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="success" className="bg-green-100 text-green-700">
                            Active
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
{canWrite && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-2"
                            onClick={() => openEdit(category)}
                          >
                            <Edit className="h-4 w-4" />
                            Edit
                          </Button>
)}
{canWrite && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-2 text-red-600 hover:text-red-700"
                            onClick={() => void deleteCategory(category)}
                            disabled={deletingId === category.id}
                          >
                            <Trash2 className="h-4 w-4" />
                            {deletingId === category.id ? "Deleting..." : "Delete"}
                          </Button>
)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit ledger</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="edit-ledger-name">Ledger name</Label>
              <Input
                id="edit-ledger-name"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                disabled={saving}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-ledger-branch">Branch</Label>
              <select
                id="edit-ledger-branch"
                value={editBranchId}
                onChange={(event) => setEditBranchId(event.target.value)}
                className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                disabled={saving}
              >
                <option value="">All branches</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-ledger-group">Group (optional)</Label>
              <DataSelect
                id="edit-ledger-group"
                value={editHeadId}
                onChange={setEditHeadId}
                options={headOptions}
                placeholder="Select primary or secondary group"
                searchable
                clearable
                disablePortal
                panelClassName="w-full"
                disabled={saving}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-ledger-tds">Is TDS applicable</Label>
                <select
                  id="edit-ledger-tds"
                  value={editIsTds}
                  onChange={(e) => setEditIsTds(e.target.value as "" | "yes" | "no")}
                  className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                  disabled={saving}
                >
                  <option value="">Not set</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-ledger-tcs">Is TCS applicable</Label>
                <select
                  id="edit-ledger-tcs"
                  value={editIsTcs}
                  onChange={(e) => setEditIsTcs(e.target.value as "" | "yes" | "no")}
                  className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white"
                  disabled={saving}
                >
                  <option value="">Not set</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ToastContainer />
    </div>
  );
}
