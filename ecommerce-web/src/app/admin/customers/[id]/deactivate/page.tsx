"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

export default function DeactivateCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [customer, setCustomer] = useState<{ name: string; email: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadCustomer() {
      try {
        const response = await fetch(`${API_V1}/customers/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) throw new Error("Could not load customer.");
        const result = await response.json() as {
          firstName: string | null;
          lastName: string | null;
          user: { email: string };
        };
        if (active) {
          setCustomer({
            name: [result.firstName, result.lastName].filter(Boolean).join(" ") || result.user.email,
            email: result.user.email,
          });
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load customer.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCustomer();
    return () => {
      active = false;
    };
  }, [id]);

  async function deactivate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/customers/${id}`, { method: "DELETE", headers: adminHeaders(false) });
      if (!response.ok) {
        const result = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not deactivate customer.");
      }
      router.push("/admin/customers");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not deactivate customer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] px-5 py-8 lg:px-8">
      <Link href={`/admin/customers/${id}`} className="text-sm font-semibold text-[#536154] hover:underline">← Back to customer</Link>
      <p className="mt-4 text-sm font-bold text-[#718071]">Customer account</p>
      <h1 className="mt-1 text-3xl font-bold">Deactivate customer</h1>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading customer…</p>
      ) : customer ? (
        <form onSubmit={deactivate} className="mt-6 rounded-2xl border border-[#e7c7c3] bg-white p-6">
          <p className="text-sm leading-6 text-[#536154]">
            Deactivate <strong>{customer.name}</strong> ({customer.email})? They will no longer be able to sign in. Existing order history will be retained.
          </p>
          {notice && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Link href={`/admin/customers/${id}`} className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">Cancel</Link>
            <button disabled={busy} className="rounded-xl bg-[#9a4b43] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Deactivating…" : "Deactivate account"}
            </button>
          </div>
        </form>
      ) : (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{notice || "Customer not found."}</p>
      )}
    </div>
  );
}
