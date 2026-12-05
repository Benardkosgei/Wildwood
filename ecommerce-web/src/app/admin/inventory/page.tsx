"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Boxes, Eye, PackagePlus, Trash2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type StockRecord = {
  id: string;
  quantity: number;
  warehouse: string;
  product: { id: string; name: string; sku: string; stockThreshold: number } | null;
  variant: {
    id: string;
    name: string;
    sku: string;
    product: { id: string; name: string; sku: string; stockThreshold: number };
  } | null;
  _count: { movements: number };
};

function itemName(record: StockRecord) {
  if (record.variant) return `${record.variant.product.name} · ${record.variant.name}`;
  return record.product?.name ?? "Unknown product";
}

function sku(record: StockRecord) {
  return record.variant?.sku ?? record.product?.sku ?? "—";
}

function threshold(record: StockRecord) {
  return record.product?.stockThreshold ?? record.variant?.product.stockThreshold ?? 0;
}

export default function InventoryAdminPage() {
  const router = useRouter();
  const [inventory, setInventory] = useState<StockRecord[]>([]);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadInventory() {
      try {
        const response = await fetch(`${API_V1}/inventory`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load inventory.");
        }
        const result = await response.json() as StockRecord[];
        if (active) setInventory(Array.isArray(result) ? result : []);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load inventory.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadInventory();
    return () => {
      active = false;
    };
  }, []);

  const filteredInventory = useMemo(
    () => lowStockOnly
      ? inventory.filter((record) => record.quantity <= threshold(record))
      : inventory,
    [inventory, lowStockOnly],
  );
  const lowStockCount = inventory.filter((record) => record.quantity <= threshold(record)).length;

  const columns: ColumnDef<StockRecord>[] = [
    {
      id: "product",
      header: "Product",
      accessorFn: itemName,
      cell: ({ row }) => <span className="font-semibold">{itemName(row.original)}</span>,
    },
    { id: "sku", header: "SKU", accessorFn: sku },
    { accessorKey: "warehouse", header: "Warehouse" },
    {
      accessorKey: "quantity",
      header: "Available",
      cell: ({ row }) => (
        <span className={row.original.quantity <= threshold(row.original) ? "font-bold text-[#9a4b43]" : "font-semibold"}>
          {row.original.quantity}
        </span>
      ),
    },
    { id: "threshold", header: "Low stock at", accessorFn: threshold },
    { id: "movements", header: "Movements", accessorFn: (row) => row._count.movements },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          label={`Actions for ${itemName(row.original)}`}
          actions={[
            { label: "View / adjust", icon: <Eye size={16} />, onClick: () => router.push(`/admin/inventory/${row.original.id}`) },
            ...(row.original.quantity === 0 && row.original._count.movements === 0
              ? [{
                  label: "Remove empty record",
                  icon: <Trash2 size={16} />,
                  destructive: true,
                  onClick: () => router.push(`/admin/inventory/${row.original.id}/delete`),
                }]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Operations</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="mt-2 text-sm text-[#718071]">Track warehouse stock and record every adjustment.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-[#fdebea] px-3 py-1.5 text-xs font-bold text-[#9a4b43]">{lowStockCount} low stock</span>
          <button
            type="button"
            onClick={() => router.push("/admin/inventory/new")}
            className="flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white"
          >
            <PackagePlus size={18} /> Add inventory
          </button>
        </div>
      </div>
      <label className="mt-5 inline-flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={lowStockOnly} onChange={(event) => setLowStockOnly(event.target.checked)} />
        Show low-stock records only
      </label>
      {notice && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading inventory…</p>
      ) : (
        <section className="mt-4 rounded-2xl border border-[#dfe4dc] bg-white">
          <DataTable
            columns={columns}
            data={filteredInventory}
            searchPlaceholder="Search products, SKUs, or warehouses"
            pageSize={10}
            emptyMessage={inventory.length ? "No inventory records match this filter." : "No inventory records found."}
          />
        </section>
      )}
      {!loading && inventory.length === 0 && !notice && (
        <p className="mt-4 flex items-center gap-2 text-xs text-[#718071]"><Boxes size={15} /> Stock records are created from initial product quantities or here.</p>
      )}
    </div>
  );
}
