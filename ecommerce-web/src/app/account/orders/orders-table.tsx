"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/admin/data-table";
import { mediaUrl } from "@/lib/api";
import type { CustomerOrder } from "@/lib/auth-dal";

type Props = { orders: CustomerOrder[] };

const STATUS_COLOURS: Record<string, string> = {
  PENDING_PAYMENT:   "bg-[#fff9eb] text-[#765b24]",
  PAYMENT_CONFIRMED: "bg-[#e3f3e6] text-[#245b38]",
  PROCESSING:        "bg-[#e8f0fb] text-[#2b4fb0]",
  READY_FOR_DISPATCH:"bg-[#edf1e9] text-[#315a43]",
  SHIPPED:           "bg-[#edf1e9] text-[#315a43]",
  OUT_FOR_DELIVERY:  "bg-[#e8f0fb] text-[#2b4fb0]",
  DELIVERED:         "bg-[#e3f3e6] text-[#245b38]",
  CANCELLED:         "bg-red-50 text-red-700",
  RETURN_REQUESTED:  "bg-[#fff9eb] text-[#765b24]",
  RETURNED:          "bg-[#fdf2fb] text-[#7a2b7a]",
  REFUNDED:          "bg-[#fdf2fb] text-[#7a2b7a]",
};

function formatMoney(amount: string, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency", currency, maximumFractionDigits: 0,
  }).format(Number(amount));
}

/** Product image stack + first item name + overflow badge */
function ProductsCell({ order }: { order: CustomerOrder }) {
  const items    = order.items ?? [];
  const total    = order._count.items;
  const previews = items.slice(0, 3);
  const overflow = total - previews.length;
  const firstName = items[0]?.name ?? "";
  const totalQty  = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="flex items-center gap-3">
      {/* stacked thumbnails */}
      <div className="flex shrink-0 items-center -space-x-2">
        {previews.map((item, idx) => {
          const img = item.product?.images?.[0];
          return (
            <div
              key={idx}
              className="relative h-9 w-9 overflow-hidden rounded-lg border-2 border-white bg-[#edf1e9] shadow-sm"
              style={{ zIndex: previews.length - idx }}
            >
              {img ? (
                <Image
                  src={mediaUrl(img.url)}
                  alt={img.altText ?? item.name}
                  fill
                  unoptimized
                  sizes="36px"
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-[9px] font-bold text-[#9aaa9a]">
                  —
                </span>
              )}
            </div>
          );
        })}
        {overflow > 0 && (
          <div className="relative z-0 grid h-9 w-9 place-items-center rounded-lg border-2 border-white bg-[#edf1e9] text-[9px] font-bold text-[#718071] shadow-sm">
            +{overflow}
          </div>
        )}
      </div>

      {/* name + qty */}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-tight text-[#172117]" title={firstName}>
          {firstName || "—"}
          {total > 1 && (
            <span className="ml-1 font-normal text-[#718071]">+{total - 1} more</span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-[#9aaa9a]">
          {totalQty} unit{totalQty !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}

export function OrdersTable({ orders }: Props) {
  const router = useRouter();

  const columns: ColumnDef<CustomerOrder>[] = [
    {
      id: "products",
      header: "Items",
      enableSorting: false,
      accessorFn: (row) => row.items?.[0]?.name ?? "",
      cell: ({ row }) => <ProductsCell order={row.original} />,
    },
    {
      accessorKey: "orderNumber",
      header: "Order",
      cell: ({ row }) => (
        <Link
          href={`/account/orders/${row.original.id}`}
          className="font-bold text-[#173f35] hover:underline"
        >
          {row.original.orderNumber}
        </Link>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span
          className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_COLOURS[row.original.status] ?? "bg-[#edf1e9] text-[#536154]"}`}
        >
          {row.original.status.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      id: "total",
      header: "Total",
      accessorFn: (row) => Number(row.payableTotal),
      cell: ({ row }) => (
        <span className="font-bold text-[#173f35]">
          {formatMoney(row.original.payableTotal, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Date",
      accessorFn: (row) => new Date(row.createdAt).getTime(),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-[#536154]">
          {new Date(row.original.createdAt).toLocaleDateString("en-KE", {
            day: "numeric", month: "short", year: "numeric",
          })}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => router.push(`/account/orders/${row.original.id}`)}
          aria-label={`View order ${row.original.orderNumber}`}
          className="grid h-8 w-8 place-items-center rounded-full text-[#718071] transition hover:bg-[#edf1e9] hover:text-[#173f35]"
        >
          <Eye size={15} aria-hidden="true" />
        </button>
      ),
    },
  ];

  return (
    <div className="rounded-[24px] border border-[#dfe4dc] bg-white">
      <DataTable
        columns={columns}
        data={orders}
        searchPlaceholder="Search orders, items or status…"
        pageSize={10}
        emptyMessage="No orders match your search."
      />
    </div>
  );
}
