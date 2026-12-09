"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

const inputClass =
  "mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 text-sm outline-none focus:border-[#173f35]";

export default function EditBrandPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminFetch(`${API_V1}/brands/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load brand.");
        return response.json() as Promise<{ name: string; slug: string }>;
      })
      .then((brand) => {
        if (active) { setName(brand.name); setSlug(brand.slug); }
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load brand.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await adminFetch(`${API_V1}/brands/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim() }),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not update brand.");
      }
      router.push("/admin/brands");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update brand.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[760px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Brands</p>
      <h1 className="mt-1 text-3xl font-bold">Edit brand</h1>
      <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
        {loading ? (
          <p className="text-sm text-[#718071]">Loading brand…</p>
        ) : (
          <>
            <label className="block text-sm font-semibold">
              Name
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Slug
              <input
                required
                maxLength={100}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className={inputClass}
              />
            </label>
            {notice && (
              <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Link href="/admin/brands" className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">
                Cancel
              </Link>
              <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
