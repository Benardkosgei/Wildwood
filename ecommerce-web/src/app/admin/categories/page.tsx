"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, FolderPlus, Pencil, Trash2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";

type Category = { id: string; name: string; slug: string };

export default function CategoriesAdminPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminFetch(`${API_V1}/categories/admin/all`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load categories.");
        return response.json() as Promise<Category[]>;
      })
      .then((data) => {
        if (active) setCategories(Array.isArray(data) ? data : []);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load categories.");
      });
    return () => {
      active = false;
    };
  }, []);

  const columns: ColumnDef<Category>[] = [
      { accessorKey: "name", header: "Name", cell: (info) => <span className="font-semibold">{info.getValue<string>()}</span> },
      { accessorKey: "slug", header: "Slug", cell: (info) => <span className="text-[#718071]">{info.getValue<string>()}</span> },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <RowActions
            label={`Actions for ${row.original.name}`}
            actions={[
              { label: "View", icon: <Eye size={16} />, onClick: () => router.push(`/admin/categories/${row.original.id}`) },
              { label: "Edit", icon: <Pencil size={16} />, onClick: () => router.push(`/admin/categories/${row.original.id}/edit`) },
              { label: "Delete", icon: <Trash2 size={16} />, destructive: true, onClick: () => router.push(`/admin/categories/${row.original.id}/delete`) },
            ]}
          />
        ),
      },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Categories</h1>
        <button
          type="button"
          onClick={() => router.push("/admin/categories/new")}
          className="flex items-center gap-2 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white"
        >
          <FolderPlus size={18} />
          Add category
        </button>
      </div>
      {notice && <p role="status" className="mt-5 rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-sm">{notice}</p>}

      <div className="mt-7">
        <section className="rounded-2xl border border-[#dfe4dc] bg-white">
          <DataTable
            columns={columns}
            data={categories}
            searchPlaceholder="Search categories"
            pageSize={10}
            emptyMessage="No categories found."
          />
        </section>
      </div>
    </div>
  );
}
