import { densityError } from "@/lib/form-validation";
// Product API Service
import { apiFetch } from "./api";
import { fetchBlob } from "@/lib/download";
import {
  Product,
  ProductType,
  ProductUsage,
  ProductsListResponse,
  ProductResponse,
  PaginationMeta,
  ProductUnit,
} from "../types/product";

export interface GetProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  branchId?: string;
  /** Optional ProductType filter — used by manufacturing to list
   *  MANUFACTURED/BOTH products only. Backend does not currently
   *  accept this query param; included for forward-compat. */
  productType?: ProductType;
}

export interface CreateProductPayload {
  name: string;
  category: string;
  description?: string;
  disclaimer?: string;
  hsnNo?: string;
  applicableGST?: number;
  baseUnit: ProductUnit;
  density?: number | string;
  operationalUnit: ProductUnit;
  minimumStockKG?: number;
  sellPricePerUnit: number;
  /**
   * PURCHASED | MANUFACTURED | BOTH. Defaults to PURCHASED server-side
   * when omitted; we send it explicitly so manufactured products are
   * properly typed at the source.
   * Composition/blending lives under Manufacturing — do not send a recipe.
   */
  productType?: ProductType;
  usageType?: ProductUsage;
  branchIds?: string[];
}

export interface UpdateProductPayload {
  name?: string;
  category?: string;
  description?: string;
  disclaimer?: string;
  hsnNo?: string;
  applicableGST?: number;
  baseUnit?: ProductUnit;
  density?: number | string;
  operationalUnit?: ProductUnit;
  minimumStockKG?: number;
  sellPricePerUnit?: number;
  productType?: ProductType;
  branchIds?: string[];
}

// Raw API response types
// The active-list endpoint is the lightweight dropdown feed; unlike the full
// list endpoint it can return the product name under `productName` (the same
// key used by the ledger / purchase-order APIs) instead of `name`.
interface RawActiveProduct extends Omit<Product, "name"> {
  name?: string;
  productName?: string;
}

interface RawActiveProductsResponse {
  success: boolean;
  message: string;
  data?: RawActiveProduct[] | { products: RawActiveProduct[] };
}

export const productApi = {
  async getAll(params?: GetProductsParams): Promise<{ success: boolean; message: string; data?: ProductsListResponse }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append("page", String(params.page));
    if (params?.limit) queryParams.append("limit", String(params.limit));
    if (params?.search) queryParams.append("search", params.search);
    if (params?.category) queryParams.append("category", params.category);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.productType) queryParams.append("productType", params.productType);

    const query = queryParams.toString();
    const url = query ? `/api/products/all-list?${query}` : "/api/products/all-list";
    return apiFetch<{ products: Product[]; meta: PaginationMeta }>(url).then((response) => ({
      success: response.success,
      message: response.message,
      data: response.data ? {
        products: response.data.products,
        meta: response.data.meta,
        pagination: response.data.meta,
      } : undefined,
    }));
  },

  // Backend may return active products as either a direct array or wrapped object.
  async getActive(branchId?: string): Promise<{ success: boolean; message: string; data?: { products: Product[] } }> {
    const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
    const response: RawActiveProductsResponse = await apiFetch(`/api/products/active-list${query}`);
    const rawProducts = Array.isArray(response.data)
      ? response.data
      : response.data?.products ?? [];

    // Normalize the name so every product dropdown can rely on `product.name`,
    // whichever key the endpoint used.
    const products: Product[] = rawProducts.map((p) => ({
      ...p,
      name: p.name?.trim() || p.productName?.trim() || p.id,
    }));

    return {
      success: response.success,
      message: response.message,
      data: response.success ? { products } : undefined,
    };
  },

  async getById(productId: string): Promise<{ success: boolean; message: string; data?: ProductResponse }> {
    return apiFetch<ProductResponse>(`/api/products/${productId}`);
  },

  async create(payload: CreateProductPayload): Promise<{ success: boolean; message: string; data?: ProductResponse }> {
    return apiFetch<ProductResponse>("/api/products/create", {
      method: "POST",
      body: productPayload(payload),
    });
  },

  async update(productId: string, payload: UpdateProductPayload): Promise<{ success: boolean; message: string; data?: ProductResponse }> {
    return apiFetch<ProductResponse>(`/api/products/update/${productId}`, {
      method: "PATCH",
      body: productPayload(payload),
    });
  },

  async updateStatus(productId: string, isActive: boolean): Promise<{ success: boolean; message: string }> {
    return apiFetch(`/api/products/toggle-status/${productId}`, {
      method: "PATCH",
      body: { isActive },
    });
  },

  // GET /api/products/all-list?export=true
  // Streams the full products list as an .xlsx file (no pagination).
  async exportExcel(params?: Omit<GetProductsParams, "page" | "limit">): Promise<{ blob: Blob; filename: string }> {
    const queryParams = new URLSearchParams();
    queryParams.append("export", "true");
    if (params?.search) queryParams.append("search", params.search);
    if (params?.category) queryParams.append("category", params.category);
    if (params?.branchId) queryParams.append("branchId", params.branchId);
    if (params?.productType) queryParams.append("productType", params.productType);

    return fetchBlob(`api/products/all-list?${queryParams.toString()}`, "products.xlsx");
  },
};

function productPayload<T extends { density?: number | string }>(payload: T) {
  const error = densityError(payload.density);
  if (error) throw new Error(error);
  return { ...payload, density: payload.density == null || payload.density === "" ? undefined : Number(payload.density) };
}
