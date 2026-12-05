"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

export default function DeleteInventoryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [record, setRecord] = useState<{ quantity: number; warehouse: string; label: string; movements: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadRecord() {
      try {
        const response = await fetch(`${API_V1}/inventory/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) throw new Error("Could not load inventory record.");
        const result = await response.json() as {
          quantity: number;
          warehouse: string;
          product: { name: string } | null;
          variant: { name: string; product: { name: string } } | null;
          _count: { movements: number };
        };
        if (active) {
          setRecord({
            quantity: result.quantity,
            warehouse: result.warehouse,
            label: result.variant ? `${result.variant.product.name} · ${result.variant.name}` : result.product?.name ?? "Inventory item",
            movements: result._count.movements,
          });
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load inventory record.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadRecord();
    return () => {
      active = false;
    };
  }, [id]);

  async function removeRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/inventory/${id}`, { method: "DELETE", headers: adminHeaders(false) });
      if (!response.ok) {
        const result = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not remove inventory record.");
      }
      router.push("/admin/inventory");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove inventory record.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] px-5 py-8 lg:px-8">
      <Link href={`/admin/inventory/${id}`} className="text-sm font-semibold text-[#536154] hover:underline">← Back to inventory record</Link>
      <p className="mt-4 text-sm font-bold text-[#718071]">Stock management</p>
      <h1 className="mt-1 text-3xl font-bold">Remove inventory record</h1>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading inventory record…</p>
      ) : record ? (
        <form onSubmit={removeRecord} className="mt-6 rounded-2xl border border-[#e7c7c3] bg-white p-6">
          <p className="text-sm leading-6 text-[#536154]">
            Remove the empty <strong>{record.label}</strong> record from <strong>{record.warehouse}</strong>?
          </p>
          <p className="mt-2 text-xs text-[#718071]">Records with stock or movement history are retained for audit purposes.</p>
          {notice && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Link href={`/admin/inventory/${id}`} className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">Cancel</Link>
            <button disabled={busy || record.quantity !== 0 || record.movements > 0} className="rounded-xl bg-[#9a4b43] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Removing…" : "Remove record"}
            </button>
          </div>
        </form>
      ) : (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{notice || "Inventory record not found."}</p>
      )}
    </div>
  );
}
