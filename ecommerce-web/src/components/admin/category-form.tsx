"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { toast } from "@/lib/swal";

export function CategoryForm({ categoryId }: { categoryId?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(Boolean(categoryId));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!categoryId) return;
    let active = true;
    adminFetch(`${API_V1}/categories/${categoryId}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load category.");
        return response.json() as Promise<{ name: string; slug: string } | null>;
      })
      .then((category) => {
        if (!category) throw new Error("Category not found.");
        if (active) {
          setName(category.name);
          setSlug(category.slug);
        }
      })
      .catch((error: unknown) => {
        if (active) void toast("error", "Could not load category", error instanceof Error ? error.message : undefined);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await adminFetch(categoryId ? `${API_V1}/categories/${categoryId}` : `${API_V1}/categories`, {
        method: categoryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? `Could not ${categoryId ? "update" : "create"} category.`);
      }
      router.push(categoryId ? `/admin/categories/${categoryId}` : "/admin/categories");
    } catch (error) {
      void toast("error", categoryId ? "Could not update" : "Could not create", error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[800px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Categories</p>
      <h1 className="mt-1 text-3xl font-bold">{categoryId ? "Edit category" : "Add category"}</h1>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading category…</p>
      ) : (
        <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
          <label className="block text-sm font-semibold">
            Name
            <input
              required
              value={name}
              onChange={(event) => {
                const value = event.target.value;
                setName(value);
                if (!categoryId) setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
              }}
              className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            Slug
            <input
              required
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
            />
          </label>
          <div className="mt-6 flex justify-end gap-2">
            <Link
              href={categoryId ? `/admin/categories/${categoryId}` : "/admin/categories"}
              className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold"
            >
              Cancel
            </Link>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Saving…" : categoryId ? "Save changes" : "Create category"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
