"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, OctagonX, PackagePlus, Pencil, Trash2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { API_V1, mediaUrl } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";

type Product = {
  id: string;
  name: string;
  slug: string;
  regularPrice: string | null;
  currency: string;
  stockQuantity: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  category?: { id: string; name: string } | null;
  images?: { url: string; altText?: string | null }[];
};

export default function ProductsAdminPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminFetch(`${API_V1}/products/admin/all`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load products.");
        return response.json() as Promise<Product[]>;
      })
      .then((data) => {
        if (active) setProducts(Array.isArray(data) ? data : []);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load products.");
      });
    return () => {
      active = false;
    };
  }, []);

  const columns: ColumnDef<Product>[] = [
      { accessorKey: "name", header: "Product", cell: ({ row }) => {
        const img = row.original.images?.[0];
        return (
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#dfe4dc] bg-[#edf1e9]">
              {img ? (
                <Image
                  src={mediaUrl(img.url)}
                  alt={img.altText ?? row.original.name}
                  fill
                  unoptimized
                  sizes="40px"
                  className="object-cover"
                />
              ) : (
                <span className="flex h-full items-center justify-center text-[9px] font-bold text-[#9aaa9a]">—</span>
              )}
            </div>
            <span className="font-semibold">{row.original.name}</span>
          </div>
        );
      }},
      {
        id: "category",
        header: "Category",
        accessorFn: (row) => row.category?.name ?? "Uncategorised",
      },
      {
        accessorKey: "regularPrice",
        header: "Price",
        accessorFn: (row) => row.regularPrice ? Number(row.regularPrice) : -1,
        cell: ({ row }) => row.original.regularPrice
          ? new Intl.NumberFormat("en-KE", { style: "currency", currency: row.original.currency }).format(Number(row.original.regularPrice))
          : "Quote",
      },
      { accessorKey: "stockQuantity", header: "Stock" },
      {
        accessorKey: "status",
        header: "Status",
        cell: (info) => {
          const status = info.getValue<string>();
          const colour = status === "ACTIVE" ? "bg-[#e7efe3] text-[#315a43]"
            : status === "DRAFT" ? "bg-[#fff2d7] text-[#8b6518]"
            : "bg-[#edf0ea] text-[#718071]";
          return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${colour}`}>{status}</span>;
        },
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <RowActions
            label={`Actions for ${row.original.name}`}
            actions={[
                { label: "View", icon: <Eye size={16} />, onClick: () => router.push(`/admin/products/${row.original.id}`) },
                { label: "Edit", icon: <Pencil size={16} />, onClick: () => router.push(`/admin/products/${row.original.id}/edit`) },
                { label: "Archive", icon: <Trash2 size={16} />, destructive: true, onClick: () => router.push(`/admin/products/${row.original.id}/archive`) },
                { label: "Delete", icon: <OctagonX size={16} />, destructive: true, onClick: () => router.push(`/admin/products/${row.original.id}/delete`) },
            ]}
          />
        ),
      },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#718071]">Catalogue</p>
          <h1 className="mt-1 text-3xl font-bold">Products</h1>
        </div>
        <button
          type="button"
          onClick={() => router.push("/admin/products/new")}
          className="flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white"
        >
          <PackagePlus size={18} />
          Add product
        </button>
      </div>

      {notice && <p role="status" className="mt-5 rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-sm">{notice}</p>}

      <div className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white">
        <DataTable
          columns={columns}
          data={products}
          searchPlaceholder="Search products"
          pageSize={10}
          emptyMessage="No products found."
        />
      </div>

    </div>
  );
}
