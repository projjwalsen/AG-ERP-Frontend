import { Agency } from "@/app/types/agency";
import { formatGstDate, gstStatusLabel } from "@/lib/gstin";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-gray-500 uppercase">{label}</p>
      <p className="text-sm text-gray-800 whitespace-pre-wrap">{value?.trim() || "—"}</p>
    </div>
  );
}

export function GstRegistrationDetails({
  agency,
}: {
  agency: Pick<
    Agency,
    | "gstin"
    | "gstLegalName"
    | "gstTradeName"
    | "gstStatus"
    | "gstTaxpayerType"
    | "gstRegistrationDate"
    | "gstAddress"
    | "gstStateCode"
    | "gstPinCode"
    | "gstVerifiedAt"
  >;
}) {
  if (!agency.gstin?.trim() || !agency.gstVerifiedAt) return null;

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
          GST registration
        </p>
        <p className="text-xs text-gray-500">Verified on {formatGstDate(agency.gstVerifiedAt)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Legal name" value={agency.gstLegalName} />
        <Field label="Trade name" value={agency.gstTradeName} />
        <Field label="Status" value={agency.gstStatus ? gstStatusLabel(agency.gstStatus) : null} />
        <Field label="Taxpayer type" value={agency.gstTaxpayerType} />
        <Field
          label="Registration date"
          value={agency.gstRegistrationDate ? formatGstDate(agency.gstRegistrationDate) : null}
        />
        <Field label="State code" value={agency.gstStateCode} />
        <Field label="PIN" value={agency.gstPinCode} />
      </div>
      <Field label="Registered address" value={agency.gstAddress} />
    </div>
  );
}

export function UnverifiedGstinNote() {
  return (
    <p className="text-sm text-amber-700">
      Not verified yet. Save the agency to verify this GSTIN.
    </p>
  );
}
