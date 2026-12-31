// Product Types - matches backend API contract

export type ProductUnit = "KG" | "LTR" | "MT" | "NOS";

// Backend enum from prisma/schema.prisma
// - PURCHASED  : only ever bought from vendors
// - MANUFACTURED: produced in-house via Manufacturing (blending)
// - BOTH       : can be purchased AND manufactured
export type ProductType = "PURCHASED" | "MANUFACTURED" | "BOTH";
export type ProductUsage = "NORMAL" | "WASTAGE";

export interface Product {
  id: string;
  sku?: string;
  name: string;
  category: string;
  description?: string;
  disclaimer?: string;
  hsnNo?: string;
  applicableGST?: number;
  baseUnit: ProductUnit;
  density?: number;
  operationalUnit: ProductUnit;
  minimumStockKG?: number;
  openingStockKG?: number;
  sellPricePerUnit: number;
  sellPriceLTR: number;
  productType?: ProductType;
  usageType?: ProductUsage;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  conversionPreview?: {
    formula?: string;
    density?: number;
    sampleKg?: number;
    equivalentLtr?: number;
  };
  availableStockKG?: number;
  availableStockLTR?: number;
  availableStockMT?: number;
  availableStockNOS?: number;
  branches?: {
    branchId: string;
    isActive?: boolean;
    branch?: { id: string; name: string; code?: string; state?: string | null };
  }[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

// Backend returns: { data: { products: Product[], meta: PaginationMeta } }
export interface ProductsListResponse {
  products: Product[];
  meta?: PaginationMeta;
  pagination?: PaginationMeta; // Alias for compatibility
}

export interface ProductResponse {
  product: Product;
}