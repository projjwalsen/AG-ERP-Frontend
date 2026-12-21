"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataSelect, type DataSelectOption } from "@/components/ui/data-select";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { PageHeader } from "@/components/layout";
import {
  CreateJournalHeadPayload,
  journalHeadApi,
} from "@/app/services/journal.service";
import {
  getJournalHeadPath,
  JournalHead,
  JournalHeadLevel,
  JournalGroupType,
} from "@/app/types/journal";

const GROUP_TYPES: JournalGroupType[] = ["ASSET", "LIABILITY", "EXPENSES", "INCOME"];

const TALLY_PRIMARY_HEADS = [
  "Branch / Divisions",
  "Capital Account",
  "Current Assets",
  "Current Liabilities",
  "Direct Expenses",
  "Fixed Assets",
  "Indirect Expenses",
  "Indirect Incomes",
  "Investments",
  "Loans (Liability)",
  "Profit & Loss A/c",
  "Purchase Accounts",
  "Sales Accounts",
];

const tallyPrimaryKey = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
const TALLY_PRIMARY_KEYS = new Set(TALLY_PRIMARY_HEADS.map(tallyPrimaryKey));

export default function NewJournalHeadPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const [heads, setHeads] = React.useState<JournalHead[]>([]);
  const [loadingHeads, setLoadingHeads] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState<CreateJournalHeadPayload>({
    name: "",
    headType: "PARENT",
    parentId: null,
    groupType: null,
  });

  React.useEffect(() => {
    const loadHeads = async () => {
      try {
        const response = await journalHeadApi.list();
        if (response.success) {
          setHeads(response.data?.journalHeads ?? []);
        } else {
          addToast(response.message || "Failed to load primary groups", "error");
        }
      } catch (error: any) {
        addToast(error?.message || "Failed to load primary groups", "error");
      } finally {
        setLoadingHeads(false);
      }
    };

    loadHeads();
  }, [addToast]);

  const parentOptions: DataSelectOption[] = heads
    .filter(
      (head) =>
        head.headType === "PARENT" &&
        (head.isActive ?? true) &&
        TALLY_PRIMARY_KEYS.has(tallyPrimaryKey(head.name))
    )
    .map((head) => ({
      value: head.id,
      label: getJournalHeadPath(head, heads),
      badge: head.groupType ?? undefined,
    }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      addToast("Name is required", "error");
      return;
    }
    if (form.headType === "SUBHEAD" && !form.parentId) {
      addToast("Primary group is required for a secondary group", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await journalHeadApi.create({
        name,
        headType: form.headType,
        parentId: form.parentId || null,
        groupType: form.headType === "PARENT" ? form.groupType || null : null,
      });

      if (!response.success) {
        addToast(response.message || "Failed to create group", "error");
        return;
      }

      addToast("Group created successfully", "success");
      router.push("/journal/groups");
    } catch (error: any) {
      addToast(error?.message || "Failed to create group", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-gray-50">
      <div className="p-6">
        <PageHeader
          title="Create Group"
          description="A secondary group sits under a Tally head such as Current Assets or Fixed Assets. Type is only a classification."
          breadcrumbs={[
            { label: "Groups", href: "/journal/groups" },
            { label: "Create Group" },
          ]}
          actions={
            <Link href="/journal/groups">
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Groups
              </Button>
            </Link>
          }
        />

        <form onSubmit={handleSubmit} className="max-w-full space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                Group Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="group-name">Name *</Label>
                <Input
                  id="group-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Gold or Ornaments"
                  required
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label>Level *</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(["PARENT", "SUBHEAD"] as JournalHeadLevel[]).map((headType) => {
                    const active = form.headType === headType;
                    return (
                      <button
                        key={headType}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            headType,
                            parentId: headType === "PARENT" ? null : form.parentId,
                            groupType: headType === "SUBHEAD" ? null : form.groupType,
                          })
                        }
                        className={
                          "h-10 rounded-lg border text-sm font-medium transition-colors " +
                          (active
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                            : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50")
                        }
                        disabled={loading}
                      >
                        {headType === "PARENT" ? "Primary" : "Secondary"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {form.headType === "PARENT" && (
                <div className="space-y-2">
                  <Label htmlFor="group-type">Type</Label>
                  <select
                    id="group-type"
                    value={form.groupType ?? ""}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        groupType: (event.target.value || null) as JournalGroupType | null,
                      })
                    }
                    className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                    disabled={loading}
                  >
                    <option value="">Select type</option>
                    {GROUP_TYPES.map((groupType) => (
                      <option key={groupType} value={groupType}>
                        {groupType}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500">
                    Optional classification. It does not create an Assets, Liabilities, Expenses, or Income group.
                  </p>
                </div>
              )}

              {form.headType === "SUBHEAD" && (
                <div className="space-y-2">
                  <Label htmlFor="group-parent">Primary Group *</Label>
                  <DataSelect
                    id="group-parent"
                    value={form.parentId ?? ""}
                    onChange={(value) => setForm({ ...form, parentId: value || null })}
                    placeholder={loadingHeads ? "Loading groups..." : "Select primary group"}
                    searchable
                    clearable
                    disablePortal
                    panelClassName="w-full"
                    options={parentOptions}
                    disabled={loading || loadingHeads}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col-reverse gap-3 pt-5 sm:flex-row sm:justify-end">
              <Link href="/journal/groups">
                <Button type="button" variant="outline" disabled={loading}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" className="gap-2" loading={loading}>
                <Save className="h-4 w-4" />
                Create Group
              </Button>
            </CardContent>
          </Card>
        </form>
      </div>
      <ToastContainer />
    </div>
  );
}
