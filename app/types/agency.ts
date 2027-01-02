// Agency Types - matches backend API contract

export interface AgencyBranch {
  branchId: string;
  openingBalance?: number;
  branch?: {
    id: string;
    name: string;
    code: string;
  };
}

export type AgencyAddressType = "BILLING" | "SHIPPING" | "BOTH";

/** An extra address of an agency, besides the main one on the agency itself. */
export interface AgencyAddress {
  id?: string;
  type: AgencyAddressType;
  label?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  stateCode?: string | null;
  pinCode?: string | null;
}

export interface Agency {
  id: string;
  name: string;
  type: "VENDOR" | "CLIENT" | "BOTH";
  gstin?: string | null;
  contactPerson?: string;
  mobileNumber?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pinCode?: string;
  panNo?: string;
  isTdsApplicable?: boolean | null;
  isTcsApplicable?: boolean | null;
  creditPeriodEnabled?: boolean;
  creditPeriodDays?: number | null;
  creditLimitEnabled?: boolean;
  /** Decimal amount. The API may send this as a numeric string. */
  creditLimit?: number | string | null;
  isActive: boolean;
  branches?: AgencyBranch[];
  addresses?: AgencyAddress[];
  createdAt?: string;
  updatedAt?: string;
  // Read-only. Returned after save. Do not send on create or update.
  gstLegalName?: string | null;
  gstTradeName?: string | null;
  gstStatus?: string | null;
  gstTaxpayerType?: string | null;
  gstRegistrationDate?: string | null;
  gstBlockStatus?: string | null;
  gstAddress?: string | null;
  gstStateCode?: string | null;
  gstPinCode?: string | null;
  gstVerifiedAt?: string | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

// Backend returns: { data: { agencies: Agency[], meta: PaginationMeta } }
export interface AgenciesListResponse {
  agencies: Agency[];
  meta?: PaginationMeta;
  pagination?: PaginationMeta; // Alias for compatibility
}

export interface AgencyResponse {
  agency: Agency;
}