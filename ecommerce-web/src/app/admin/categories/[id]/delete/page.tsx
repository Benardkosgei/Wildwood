"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

export default function DeleteCategoryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/categories/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load category.");
        return response.json() as Promise<{ name: string } | null>;
      })
      .then((category) => {
        if (!category) throw new Error("Category not found.");
        if (active) setName(category.name);
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load category.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/categories/${id}`, { method: "DELETE", headers: adminHeaders(false) });
      if (!response.ok) {
        const data = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not delete category.");
      }
      router.push("/admin/categories");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete category.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[760px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Categories</p>
      <h1 className="mt-1 text-3xl font-bold">Delete category</h1>
      <form onSubmit={remove} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
        {loading ? (
          <p className="text-sm text-[#718071]">Loading category…</p>
        ) : (
          <>
            <p className="text-sm leading-6 text-[#536154]">
              Permanently delete <span className="font-bold text-[#172117]">{name || "this category"}</span>? This action cannot be undone.
            </p>
            {notice && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <Link href={`/admin/categories/${id}`} className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">Cancel</Link>
              <button type="submit" disabled={busy || !name} className="rounded-xl bg-[#9a4b43] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Deleting…" : "Delete category"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
