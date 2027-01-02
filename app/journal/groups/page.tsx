"use client";

import * as React from "react";
import { useAppSelector } from "@/app/store/hooks";
import { hasModulePermission } from "@/lib/usePermissions";
import {
  Plus, Search, Eye, MoreHorizontal, RefreshCw, Tag, Layers,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { journalHeadApi } from "@/app/services/journal.service";
import {
  JournalHead,
  JournalGroupType,
  getJournalHeadPath,
} from "@/app/types/journal";

const GROUP_TYPES: JournalGroupType[] = ["ASSET", "LIABILITY", "EXPENSES", "INCOME"];

const groupTypeColors: Record<string, string> = {
  ASSET: "bg-blue-100 text-blue-700",
  LIABILITY: "bg-amber-100 text-amber-700",
  EXPENSES: "bg-red-100 text-red-700",
  INCOME: "bg-green-100 text-green-700",
};

export default function GroupsPage() {
  const canWrite = hasModulePermission(useAppSelector((state) => state.auth.permissions), "ACCOUNT_GROUP", "WRITE");
  const { addToast } = useToast();
  const [loading, setLoading] = React.useState(true);
  const [heads, setHeads] = React.useState<JournalHead[]>([]);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [viewModalOpen, setViewModalOpen] = React.useState(false);
  const [selectedHead, setSelectedHead] = React.useState<JournalHead | null>(null);
  const [typeDraft, setTypeDraft] = React.useState<JournalGroupType | "">("");
  const [savingType, setSavingType] = React.useState(false);

  React.useEffect(() => {
    fetchHeads();
  }, [searchTerm, typeFilter]);

  const fetchHeads = async () => {
    setLoading(true);
    try {
      const res = await journalHeadApi.list({
        search: searchTerm || undefined,
      });
      let list = res.data?.journalHeads ?? [];
      if (typeFilter) {
        list = list.filter((h) => h.groupType === typeFilter);
      }
      setHeads(list);
    } catch (err: any) {
      addToast(err?.message || "Failed to load groups", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleView = async (head: JournalHead) => {
    setViewModalOpen(true);
    setTypeDraft(head.groupType ?? "");
    try {
      const res = await journalHeadApi.getById(head.id);
      if (res.success && res.data) {
        setSelectedHead(res.data.journalHead);
        setTypeDraft(res.data.journalHead.groupType ?? "");
      } else {
        addToast(res.message || "Failed to load group", "error");
      }
    } catch (err: any) {
      addToast(err?.message || "Failed to load group", "error");
    }
  };

  const handleSaveType = async () => {
    if (!selectedHead || selectedHead.headType !== "PARENT") return;
    setSavingType(true);
    try {
      const res = await journalHeadApi.update(selectedHead.id, {
        groupType: typeDraft || null,
      });
      if (!res.success || !res.data?.journalHead) {
        addToast(res.message || "Failed to save type", "error");
        return;
      }
      setSelectedHead(res.data.journalHead);
      addToast("Type saved", "success");
      fetchHeads();
    } catch (err: any) {
      addToast(err?.message || "Failed to save type", "error");
    } finally {
      setSavingType(false);
    }
  };

  const handleToggleStatus = async (head: JournalHead) => {
    try {
      const newStatus = !(head.isActive ?? true);
      const res = await journalHeadApi.update(head.id, { isActive: newStatus });
      if (res.success) {
        addToast(`Group ${newStatus ? "activated" : "deactivated"} successfully`, "success");
        fetchHeads();
      } else {
        addToast(res.message || "Failed to update status", "error");
      }
    } catch (err: any) {
      addToast(err?.message || "Failed to update status", "error");
    }
  };

  const handleDelete = async (head: JournalHead) => {
    if (!window.confirm(`Delete group "${head.name}"? This cannot be undone.`)) return;
    try {
      const res = await journalHeadApi.remove(head.id);
      if (res.success) {
        addToast("Group deleted successfully", "success");
        fetchHeads();
      } else {
        addToast(res.message || "Failed to delete group", "error");
      }
    } catch (err: any) {
      addToast(err?.message || "Failed to delete group", "error");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-100 rounded-lg">
            <Layers className="h-5 w-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Groups</h1>
            <p className="text-gray-500 mt-1">
              Manage primary and secondary journal groups
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">All Groups</h2>
            <p className="text-sm text-gray-500">Primary and secondary heads used by journals and ledgers</p>
          </div>
{canWrite && (
          <Link href="/journal/heads/new">
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Add Group
            </Button>
          </Link>
)}
        </div>

        <div className="flex items-center gap-4 bg-white p-4 rounded-lg border border-gray-200">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search by name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            <option value="">All Types</option>
            {(["ASSET", "LIABILITY", "EXPENSES", "INCOME"] as JournalGroupType[]).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={fetchHeads}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {loading ? (
          <Card>
            <CardContent className="p-0">
              <div className="space-y-4 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : heads.length > 0 ? (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Name</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Level</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Type</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Ledger</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {heads.map((h) => (
                      <tr key={h.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 bg-indigo-100 rounded-lg">
                              <Tag className="h-4 w-4 text-indigo-600" />
                            </div>
                            <div>
                              <span className="font-medium text-gray-900">{h.name}</span>
                              {h.parentId && (
                                <p className="text-xs text-gray-500">
                                  {getJournalHeadPath(h, heads)}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="bg-gray-50 text-gray-700">
                            {h.headType === "SUBHEAD" ? "Secondary" : "Primary"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {h.groupType ? (
                            <Badge className={groupTypeColors[h.groupType] || "bg-gray-100 text-gray-700"}>
                              {h.groupType}
                            </Badge>
                          ) : (
                            <span className="text-sm text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm max-w-xl">
                          {h.ledger ? (
                            <div className="flex flex-col">
                              <span className="font-mono text-xs">{h.ledger.code}</span>
                              <span className="text-xs text-gray-500">{h.ledger.name}</span>
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={(h.isActive ?? true) ? "success" : "error"}
                            className={(h.isActive ?? true) ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                          >
                            {(h.isActive ?? true) ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onClick={() => handleView(h)}>
                                <Eye className="mr-2 h-4 w-4" />View
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
{canWrite && (
                              <DropdownMenuItem
                                onClick={() => handleToggleStatus(h)}
                                className={(h.isActive ?? true) ? "text-red-600" : "text-green-600"}
                              >
                                {(h.isActive ?? true) ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
)}
{canWrite && (
                              <DropdownMenuItem
                                onClick={() => handleDelete(h)}
                                className="text-red-600"
                              >
                                Delete
                              </DropdownMenuItem>
)}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-12 text-center">
              <Tag className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No groups found</p>
{canWrite && (
              <Link href="/journal/heads/new">
                <Button variant="outline" className="mt-4 gap-2">
                  <Plus className="h-4 w-4" />
                  Add First Group
                </Button>
              </Link>
)}
            </CardContent>
          </Card>
        )}
      </div>

      {viewModalOpen && selectedHead && (
        <Dialog open={viewModalOpen} onOpenChange={(isOpen) => !isOpen && setViewModalOpen(false)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5 text-indigo-600" />
                Group Details
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div>
                  <p className="text-xs text-gray-500 uppercase">Name</p>
                  <p className="font-medium">{selectedHead.name}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Level</p>
                  <p className="font-medium">
                    {selectedHead.headType === "SUBHEAD" ? "Secondary" : "Primary"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Type</p>
                  {selectedHead.headType === "PARENT" ? (
                    <div className="mt-1 flex items-center gap-2">
                      <select
                        value={typeDraft}
                        onChange={(event) => setTypeDraft(event.target.value as JournalGroupType | "")}
                        className="h-9 flex-1 rounded-lg border border-gray-200 bg-white px-2 text-sm"
                        disabled={savingType}
                      >
                        <option value="">None</option>
                        {GROUP_TYPES.map((groupType) => (
                          <option key={groupType} value={groupType}>
                            {groupType}
                          </option>
                        ))}
                      </select>
                      <Button type="button" size="sm" onClick={() => void handleSaveType()} disabled={savingType}>
                        Save
                      </Button>
                    </div>
                  ) : selectedHead.groupType ? (
                    <Badge className={groupTypeColors[selectedHead.groupType] || "bg-gray-100 text-gray-700"}>
                      {selectedHead.groupType}
                    </Badge>
                  ) : (
                    <p className="font-medium text-gray-500">None</p>
                  )}
                  <p className="mt-1 text-xs text-gray-500">
                    Type classifies the head. Trial Balance still uses Current Assets, Fixed Assets, and the other Tally groups.
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Status</p>
                  <Badge
                    variant={(selectedHead.isActive ?? true) ? "success" : "error"}
                    className={(selectedHead.isActive ?? true) ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}
                  >
                    {(selectedHead.isActive ?? true) ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
              {selectedHead.ledger && (
                <div className="border rounded-lg p-4">
                  <p className="text-xs text-gray-500 uppercase mb-1">Linked Ledger</p>
                  <p className="font-mono text-sm">{selectedHead.ledger.code}</p>
                  <p className="font-medium">{selectedHead.ledger.name}</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setViewModalOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <ToastContainer />
    </div>
  );
}
