"use client";

import * as React from "react";
import { Briefcase, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast, ToastContainer } from "@/components/ui/toast";
import { agencyApi, CreateAgencyPayload } from "@/app/services/agency.service";
import { metaApi } from "@/app/services/meta.service";
import { useRouter } from "next/navigation";

// Indian mobile: 10 digits starting 6-9, optionally prefixed with
// +91, 91, or 0. Spaces and hyphens are ignored.
function validateMobileNumber(value?: string): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  const compact = raw.replace(/[\s-]/g, "");
  return /^(\+91|91|0)?[6-9]\d{9}$/.test(compact)
    ? ""
    : "Enter a valid 10-digit mobile number";
}

// Indian PAN: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F).
function validatePanNumber(value?: string): string {
  const raw = (value || "").trim().toUpperCase();
  if (!raw) return "";
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(raw)
    ? ""
    : "Enter a valid PAN (e.g. ABCDE1234F)";
}

interface AgencyFieldErrors {
  mobileNumber?: string;
  panNo?: string;
}

export default function NewAgencyPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const [errors, setErrors] = React.useState<AgencyFieldErrors>({});

  const [loading, setLoading] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [states, setStates] = React.useState<{ name: string; isoCode: string; stateCode: string }[]>([]);

  const [form, setForm] = React.useState<CreateAgencyPayload>({
    name: "",
    type: "VENDOR",
    gstin: "",
    contactPerson: "",
    mobileNumber: "",
    email: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    stateCode: "",
    pinCode: "",
    panNo: "",
    isTdsApplicable: false,
    isTcsApplicable: false,
    branches: [],
  });

  React.useEffect(() => {
    fetchStates();
  }, []);

  const fetchStates = async () => {
    try {
      const response = await metaApi.getStates();
      if (response.success && response.data?.states) {
        setStates(response.data.states);
      }
    } catch (err) {
      console.error("Failed to fetch states", err);
    }
  };

  const handleStateChange = (stateName: string) => {
    const selectedState = states.find((s) => s.name === stateName);
    if (selectedState) {
      setForm({ ...form, state: stateName, stateCode: selectedState.stateCode });
    }
  };

  const validateFields = (values: CreateAgencyPayload): AgencyFieldErrors => {
    const next: AgencyFieldErrors = {};
    const mobileError = validateMobileNumber(values.mobileNumber);
    if (mobileError) next.mobileNumber = mobileError;
    const panError = validatePanNumber(values.panNo);
    if (panError) next.panNo = panError;
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.type) {
      addToast("Name and type are required", "error");
      return;
    }
    const fieldErrors = validateFields(form);
    setErrors(fieldErrors);
    if (fieldErrors.mobileNumber || fieldErrors.panNo) {
      addToast(fieldErrors.mobileNumber || fieldErrors.panNo || "Fix the highlighted fields", "error");
      document
        .getElementById(fieldErrors.mobileNumber ? "mobileNumber" : "panNo")
        ?.focus();
      return;
    }
    setShowConfirm(true);
  };

  const handleConfirmCreate = async () => {
    setShowConfirm(false);
    setLoading(true);
    try {
      const response = await agencyApi.create(form);
      if (response && response.success) {
        addToast("Agency created successfully", "success");
        router.push("/agencies");
      } else {
        addToast(response?.message || "Failed to create agency", "error");
        setLoading(false);
      }
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.message || "Failed to create agency";
      addToast(errorMsg, "error");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mb-6">
        <Button
          variant="ghost"
          className="gap-2 mb-4"
          onClick={() => router.push("/agencies")}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Agencies
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">Add New Agency</h1>
        <p className="text-gray-500 mt-1">Create a new vendor, client, or both</p>
      </div>

      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-blue-600" />
            Agency Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Agency Name *</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., ABC Suppliers"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Agency Type *</Label>
                <select
                  id="type"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                >
                  <option value="VENDOR">Vendor</option>
                  <option value="CLIENT">Client</option>
                  <option value="BOTH">Both</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="isTdsApplicable">Is TDS available</Label>
                <select
                  id="isTdsApplicable"
                  value={form.isTdsApplicable ? "yes" : "no"}
                  onChange={(e) =>
                    setForm({ ...form, isTdsApplicable: e.target.value === "yes" })
                  }
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="isTcsApplicable">Is TCS available</Label>
                <select
                  id="isTcsApplicable"
                  value={form.isTcsApplicable ? "yes" : "no"}
                  onChange={(e) =>
                    setForm({ ...form, isTcsApplicable: e.target.value === "yes" })
                  }
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="gstin">GSTIN</Label>
                <Input
                  id="gstin"
                  value={form.gstin || ""}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                  className="font-mono uppercase"
                  placeholder="27AABCU9603R1ZM"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="panNo">PAN Number</Label>
                <Input
                  id="panNo"
                  value={form.panNo || ""}
                  onChange={(e) => {
                    const panNo = e.target.value.toUpperCase();
                    setForm({ ...form, panNo });
                    // Re-check while typing only once an error is showing,
                    // so a half-typed PAN doesn't flash an error.
                    setErrors((prev) =>
                      prev.panNo
                        ? { ...prev, panNo: validatePanNumber(panNo) || undefined }
                        : prev
                    );
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({
                      ...prev,
                      panNo: validatePanNumber(form.panNo) || undefined,
                    }))
                  }
                  error={errors.panNo}
                  aria-invalid={Boolean(errors.panNo)}
                  className="font-mono uppercase"
                  placeholder="ABCDE1234F"
                  maxLength={10}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="stateCode">State Code</Label>
                <Input
                  id="stateCode"
                  value={form.stateCode || ""}
                  readOnly
                  className="bg-gray-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contactPerson">Contact Person</Label>
                <Input
                  id="contactPerson"
                  value={form.contactPerson || ""}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  placeholder="John Doe"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mobileNumber">Mobile Number</Label>
                <Input
                  id="mobileNumber"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={form.mobileNumber || ""}
                  onChange={(e) => {
                    // Keep only digits, +, spaces and hyphens while typing.
                    const mobileNumber = e.target.value.replace(/[^\d+\s-]/g, "");
                    setForm({ ...form, mobileNumber });
                    setErrors((prev) =>
                      prev.mobileNumber
                        ? {
                            ...prev,
                            mobileNumber:
                              validateMobileNumber(mobileNumber) || undefined,
                          }
                        : prev
                    );
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({
                      ...prev,
                      mobileNumber:
                        validateMobileNumber(form.mobileNumber) || undefined,
                    }))
                  }
                  error={errors.mobileNumber}
                  aria-invalid={Boolean(errors.mobileNumber)}
                  placeholder="+91 9876543210"
                  maxLength={15}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={form.email || ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="contact@agency.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="addressLine1">Address Line 1</Label>
              <Input
                id="addressLine1"
                value={form.addressLine1 || ""}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
                placeholder="123 Business Park, Road No. 5"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="addressLine2">Address Line 2</Label>
              <Input
                id="addressLine2"
                value={form.addressLine2 || ""}
                onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
                placeholder="Optional address line"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={form.city || ""}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State</Label>
                <select
                  id="state"
                  value={form.state || ""}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Select state</option>
                  {states.map((state) => (
                    <option key={state.isoCode} value={state.name}>{state.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pinCode">Pin Code</Label>
                <Input
                  id="pinCode"
                  value={form.pinCode || ""}
                  onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                  placeholder="400001"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => router.push("/agencies")}>
                Cancel
              </Button>
              <Button type="submit" loading={loading}>
                Create Agency
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="max-w-sm w-full mx-4">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-amber-100 rounded-full">
                  <svg className="h-6 w-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Confirm Create Agency</h3>
              </div>
              <p className="text-gray-600 mb-6">
                Are you sure you want to create agency <span className="font-semibold text-gray-900">{form.name}</span>?
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowConfirm(false)}>Cancel</Button>
                <Button onClick={handleConfirmCreate} loading={loading}>
                  Yes, Create
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <ToastContainer />
    </div>
  );
}