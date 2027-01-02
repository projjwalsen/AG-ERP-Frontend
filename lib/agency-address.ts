import type { Agency, AgencyAddress } from "@/app/types/agency";

/** Stands for the address on the agency itself. Keep in step with the backend. */
export const MAIN_ADDRESS = "MAIN";

export const emptyAgencyAddress = (type: AgencyAddress["type"] = "SHIPPING"): AgencyAddress => ({
  type,
  label: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pinCode: "",
});

/** First problem in the list, or an empty string. */
export function agencyAddressesError(addresses: AgencyAddress[]): string {
  for (const [index, address] of addresses.entries()) {
    if (!address.addressLine1.trim()) return `Address line 1 is required for address ${index + 1}`;
    const pinCode = address.pinCode?.trim();
    if (pinCode && !/^[1-9][0-9]{5}$/.test(pinCode)) {
      return `Enter a valid 6-digit PIN code for address ${index + 1}`;
    }
  }
  return "";
}

type AddressLines = Pick<
  Agency,
  "addressLine1" | "addressLine2" | "city" | "state" | "pinCode"
> | AgencyAddress;

export const formatAgencyAddress = (address: AddressLines) =>
  [address.addressLine1, address.addressLine2, address.city, address.state, address.pinCode]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");

export interface AgencyAddressOption {
  value: string;
  label: string;
  description: string;
}

/** Addresses a sale can bill or ship to, the main one first. */
export function agencyAddressOptions(
  agency: Agency | undefined,
  use: "BILLING" | "SHIPPING"
): AgencyAddressOption[] {
  if (!agency) return [];
  const main = formatAgencyAddress(agency);
  const extra = (agency.addresses ?? []).filter(
    (address) => address.id && (address.type === use || address.type === "BOTH")
  );
  return [
    ...(main ? [{ value: MAIN_ADDRESS, label: "Main address", description: main }] : []),
    ...extra.map((address, index) => ({
      value: address.id!,
      label: address.label?.trim() || `${use === "BILLING" ? "Billing" : "Shipping"} address ${index + 1}`,
      description: formatAgencyAddress(address),
    })),
  ];
}

/**
 * The address to start with. Bills go to the main address. Goods go to the saved
 * shipping address when there is one; with several, the user has to choose.
 */
export function defaultAddressId(options: AgencyAddressOption[], use: "BILLING" | "SHIPPING") {
  if (use === "BILLING") return options[0]?.value ?? "";
  const saved = options.filter((option) => option.value !== MAIN_ADDRESS);
  return saved.length === 1 ? saved[0].value : "";
}
