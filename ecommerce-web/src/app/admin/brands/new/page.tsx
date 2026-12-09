"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";

const inputClass =
  "mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 text-sm outline-none focus:border-[#173f35]";

function toSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export default function NewBrandPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await adminFetch(`${API_V1}/brands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim() || toSlug(name) }),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not create brand.");
      }
      router.push("/admin/brands");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create brand.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[760px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Brands</p>
      <h1 className="mt-1 text-3xl font-bold">Add brand</h1>
      <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
        <label className="block text-sm font-semibold">
          Name
          <input
            required
            maxLength={100}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSlug(toSlug(e.target.value));
            }}
            placeholder="e.g. Wildwood Outdoors"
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
            placeholder="e.g. wildwood-outdoors"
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
            {busy ? "Creating…" : "Create brand"}
          </button>
        </div>
      </form>
    </div>
  );
}
