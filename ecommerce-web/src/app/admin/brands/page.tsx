"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Brand = {
  id: string;
  name: string;
  slug: string;
};

type BrandForm = {
  name: string;
  slug: string;
};

const emptyForm: BrandForm = { name: "", slug: "" };

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#dfe4dc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#173f35]";

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function apiError(data: { message?: string | string[] }, fallback: string) {
  return Array.isArray(data.message) ? data.message.join(", ") : (data.message ?? fallback);
}

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [form, setForm] = useState<BrandForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);

  const loadBrands = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_V1}/brands`, {
        headers: adminHeaders(false),
        cache: "no-store",
      });
      const data = (await response.json()) as Brand[] | { message?: string | string[] };
      if (!response.ok || !Array.isArray(data)) {
        throw new Error(apiError(data as { message?: string | string[] }, "Could not load brands."));
      }
      setBrands(data);
    } catch (reason) {
      setIsError(true);
      setNotice(reason instanceof Error ? reason.message : "Could not load brands.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  function handleNameChange(value: string) {
    setForm((previous) => ({
      ...previous,
      name: value,
      // Only auto-generate slug when creating (not editing)
      ...(editingId ? {} : { slug: toSlug(value) }),
    }));
  }

  function startEdit(brand: Brand) {
    setEditingId(brand.id);
    setForm({ name: brand.name, slug: brand.slug });
    setNotice("");
    setIsError(false);
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setNotice("");
    setIsError(false);
  }

  async function saveBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setIsError(false);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || toSlug(form.name),
    };
    try {
      const response = await fetch(
        `${API_V1}/brands${editingId ? `/${editingId}` : ""}`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: adminHeaders(),
          body: JSON.stringify(payload),
        },
      );
      const data = (await response.json()) as { message?: string | string[] };
      if (!response.ok) throw new Error(apiError(data, "Could not save brand."));
      resetForm();
      setNotice(editingId ? "Brand updated." : "Brand created.");
      await loadBrands();
    } catch (reason) {
      setIsError(true);
      setNotice(reason instanceof Error ? reason.message : "Could not save brand.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteBrand(brand: Brand) {
    if (!window.confirm(`Delete brand "${brand.name}"? This cannot be undone.`)) return;
    setBusy(true);
    setIsError(false);
    try {
      const response = await fetch(`${API_V1}/brands/${brand.id}`, {
        method: "DELETE",
        headers: adminHeaders(false),
      });
      const data = (await response.json()) as { message?: string | string[] };
      if (!response.ok) throw new Error(apiError(data, "Could not delete brand."));
      setNotice("Brand deleted.");
      await loadBrands();
    } catch (reason) {
      setIsError(true);
      setNotice(reason instanceof Error ? reason.message : "Could not delete brand.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[900px] space-y-6 px-5 py-8 lg:px-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-[.14em] text-[#718071]">Catalogue</p>
        <h1 className="mt-1 text-3xl font-bold">Brands</h1>
        <p className="mt-2 text-sm text-[#718071]">Create and manage product brands.</p>
      </header>

      <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
        <h2 className="text-lg font-bold">{editingId ? "Edit brand" : "Create brand"}</h2>
        <form onSubmit={saveBrand} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Name
            <input
              required
              maxLength={80}
              value={form.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Wildwood Outdoors"
              className={inputClass}
            />
          </label>
          <label className="text-sm font-semibold">
            Slug
            <input
              required
              maxLength={80}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="e.g. wildwood-outdoors"
              className={inputClass}
            />
          </label>

          {notice && (
            <p
              role={isError ? "alert" : "status"}
              className={`rounded-xl px-4 py-3 text-sm sm:col-span-2 ${
                isError ? "bg-red-50 text-red-700" : "bg-[#edf1e9] text-[#315a43]"
              }`}
            >
              {notice}
            </p>
          )}

          <div className="flex justify-end gap-3 sm:col-span-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-full border border-[#cfd7cb] px-5 py-3 text-sm font-bold"
              >
                Cancel edit
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
            >
              {busy ? "Saving…" : editingId ? "Save changes" : "Create brand"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
        <div className="border-b border-[#edf0ea] px-5 py-4">
          <h2 className="font-bold">All brands</h2>
        </div>
        {loading ? (
          <p className="p-5 text-sm text-[#718071]">Loading brands…</p>
        ) : brands.length === 0 ? (
          <p className="p-5 text-sm text-[#718071]">No brands have been created yet.</p>
        ) : (
          <div className="divide-y divide-[#edf0ea]">
            {brands.map((brand) => (
              <article
                key={brand.id}
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="font-bold">{brand.name}</h3>
                  <p className="mt-0.5 text-sm text-[#718071]">{brand.slug}</p>
                </div>
                <div className="flex gap-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startEdit(brand)}
                    className="text-sm font-bold text-[#173f35] underline underline-offset-2"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void deleteBrand(brand)}
                    className="text-sm font-bold text-[#9a4b43] underline underline-offset-2"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
