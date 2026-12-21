import { formatCurrency } from "@/lib/utils";
import { lineGstAmount, subgroupPath } from "@/lib/asset-order";

interface SavedAssetLine {
  id: string;
  assetName?: string | null;
  quantity: string | number;
  unit?: string | null;
  gstPercent?: string | number | null;
  totalAmount?: string | number | null;
  ledger?: { name?: string | null } | null;
  ledgerGroup?: { name?: string | null } | null;
  ledgerSubGroup?: { name?: string | null } | null;
  purchasePrice?: string | number | null;
  sellingPrice?: string | number | null;
}

export function SavedAssetLines({
  items,
  priceKey,
}: {
  items: SavedAssetLine[];
  priceKey: "purchasePrice" | "sellingPrice";
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr className="border-b border-gray-200">
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Asset</th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Qty</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Unit</th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Price</th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">GST %</th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">GST amount</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Sub group</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Ledger</th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Line total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {items.map((item) => {
            const price = Number(item[priceKey] || 0);
            const quantity = Number(item.quantity || 0);
            const gstPercent = Number(item.gstPercent || 0);
            const amounts = lineGstAmount(quantity, price, gstPercent);
            return (
              <tr key={item.id}>
                <td className="px-4 py-3 font-medium">{item.assetName || "-"}</td>
                <td className="px-4 py-3 text-right">{quantity.toLocaleString("en-IN")}</td>
                <td className="px-4 py-3">{item.unit || "NOS"}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(price)}</td>
                <td className="px-4 py-3 text-right">{gstPercent.toFixed(2)}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(amounts.gst)}</td>
                <td className="px-4 py-3">{subgroupPath(item)}</td>
                <td className="px-4 py-3">{item.ledger?.name || "-"}</td>
                <td className="px-4 py-3 text-right font-semibold text-green-700">
                  {formatCurrency(Number(item.totalAmount || amounts.total))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
