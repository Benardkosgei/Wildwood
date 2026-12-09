"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";

type Brand = {
  id: string;
  name: string;
  slug: string;
  _count: { products: number };
};

export default function AdminBrandsPage() {
  const router = useRouter();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminFetch(`${API_V1}/brands`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load brands.");
        return response.json() as Promise<Brand[]>;
      })
      .then((data) => {
        if (active) setBrands(Array.isArray(data) ? data : []);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load brands.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const columns: ColumnDef<Brand>[] = [
    {
      accessorKey: "name",
      header: "Brand",
      cell: (info) => <span className="font-semibold">{info.getValue<string>()}</span>,
    },
    {
      accessorKey: "slug",
      header: "Slug",
      cell: (info) => <span className="text-[#718071]">{info.getValue<string>()}</span>,
    },
    {
      id: "products",
      header: "Products",
      accessorFn: (row) => row._count.products,
      cell: (info) => <span>{info.getValue<number>()}</span>,
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          label={`Actions for ${row.original.name}`}
          actions={[
            {
              label: "Edit",
              icon: <Pencil size={16} />,
              onClick: () => router.push(`/admin/brands/${row.original.id}/edit`),
            },
            {
              label: "Delete",
              icon: <Trash2 size={16} />,
              destructive: true,
              onClick: () => router.push(`/admin/brands/${row.original.id}/delete`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Brands</h1>
          <p className="mt-2 text-sm text-[#718071]">Create and manage product brands.</p>
        </div>
        <button
          type="button"
          onClick={() => router.push("/admin/brands/new")}
          className="flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white"
        >
          <Plus size={18} />
          Add brand
        </button>
      </div>

      {notice && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {notice}
        </p>
      )}

      <div className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white">
        <DataTable
          columns={columns}
          data={brands}
          searchPlaceholder="Search brands"
          pageSize={15}
          emptyMessage={loading ? "Loading brands…" : "No brands have been created yet."}
        />
      </div>
    </div>
  );
}
