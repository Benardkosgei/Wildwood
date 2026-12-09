"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

export default function DeleteBrandPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    adminFetch(`${API_V1}/brands/${id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load brand.");
        return response.json() as Promise<{ name: string }>;
      })
      .then((brand) => { if (active) setName(brand.name); })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load brand.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await adminFetch(`${API_V1}/brands/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const text = await response.text();
        let message = "Could not delete brand.";
        if (text) {
          try {
            const body = JSON.parse(text) as { message?: string | string[] };
            if (body.message) message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
          } catch { /* use default */ }
        }
        throw new Error(message);
      }
      router.push("/admin/brands");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete brand.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[760px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Brands</p>
      <h1 className="mt-1 text-3xl font-bold">Delete brand</h1>
      <form onSubmit={remove} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
        {loading ? (
          <p className="text-sm text-[#718071]">Loading brand…</p>
        ) : (
          <>
            <p className="text-sm leading-6 text-[#536154]">
              Delete <span className="font-bold text-[#172117]">{name || "this brand"}</span>? This cannot be undone.
              Any products assigned to this brand will need to be reassigned.
            </p>
            {notice && (
              <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Link href="/admin/brands" className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">
                Cancel
              </Link>
              <button type="submit" disabled={busy || !name} className="rounded-xl bg-[#9a4b43] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Deleting…" : "Delete brand"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
