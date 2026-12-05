"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Movement = { id: string; quantityDelta: number; reason: string; actorUserId: string | null; createdAt: string };
type InventoryRecord = {
  id: string;
  productId: string | null;
  variantId: string | null;
  quantity: number;
  warehouse: string;
  product: { id: string; name: string; sku: string; stockQuantity: number; stockThreshold: number } | null;
  variant: {
    id: string;
    name: string;
    sku: string;
    stockQuantity: number;
    product: { id: string; name: string; sku: string; status: string; stockThreshold: number };
  } | null;
  movements: Movement[];
  _count: { movements: number };
};

function getName(record: InventoryRecord) {
  return record.variant
    ? `${record.variant.product.name} · ${record.variant.name}`
    : record.product?.name ?? "Inventory record";
}

export default function InventoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [record, setRecord] = useState<InventoryRecord | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadInventory() {
      try {
        const response = await fetch(`${API_V1}/inventory/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load inventory record.");
        }
        const result = await response.json() as InventoryRecord;
        if (active) {
          setRecord(result);
          setWarehouse(result.warehouse);
        }
      } catch (error) {
        if (active) {
          setIsError(true);
          setNotice(error instanceof Error ? error.message : "Could not load inventory record.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadInventory();
    return () => {
      active = false;
    };
  }, [id]);

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record) return;
    const quantityDelta = delta === "" ? undefined : Number(delta);
    if (quantityDelta === 0) {
      setIsError(true);
      setNotice("Stock adjustment must not be zero.");
      return;
    }
    if (quantityDelta !== undefined && !reason.trim()) {
      setIsError(true);
      setNotice("Enter a reason for the stock adjustment.");
      return;
    }
    setBusy(true);
    setNotice("");
    setIsError(false);
    try {
      const response = await fetch(`${API_V1}/inventory/${id}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({
          ...(quantityDelta !== undefined ? { quantityDelta, reason } : {}),
          warehouse,
        }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not save inventory changes.");
      }
      const result = await response.json() as InventoryRecord;
      setRecord(result);
      setDelta("");
      setReason("");
      setNotice("Inventory updated and movement recorded.");
    } catch (error) {
      setIsError(true);
      setNotice(error instanceof Error ? error.message : "Could not save inventory changes.");
    } finally {
      setBusy(false);
    }
  }

  const minimum = record?.product?.stockThreshold ?? record?.variant?.product.stockThreshold ?? 0;

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 lg:px-8">
      <Link href="/admin/inventory" className="text-sm font-semibold text-[#536154] hover:underline">← Back to inventory</Link>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading inventory record…</p>
      ) : !record ? (
        <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{notice || "Inventory record not found."}</p>
      ) : (
        <>
          <p className="mt-4 text-sm font-bold text-[#718071]">Stock management</p>
          <h1 className="mt-1 text-3xl font-bold">{getName(record)}</h1>
          <p className="mt-2 text-sm text-[#718071]">{record.variant?.sku ?? record.product?.sku} · {record.warehouse}</p>
          {notice && <p role={isError ? "alert" : "status"} className={`mt-5 rounded-xl px-4 py-3 text-sm ${isError ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{notice}</p>}

          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,1fr)]">
            <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <p className="text-sm font-semibold text-[#718071]">Available quantity</p>
              <p className="mt-1 text-4xl font-bold">{record.quantity}</p>
              <p className={`mt-2 text-sm ${record.quantity <= minimum ? "font-semibold text-[#9a4b43]" : "text-[#718071]"}`}>
                Low stock threshold: {minimum}
              </p>
              {record.quantity === 0 && record._count.movements === 0 && (
                <Link href={`/admin/inventory/${id}/delete`} className="mt-5 inline-block text-sm font-semibold text-[#9a4b43] hover:underline">Remove empty record</Link>
              )}
            </section>

            <form onSubmit={saveChanges} className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <h2 className="text-lg font-bold">Adjust stock</h2>
              <p className="mt-1 text-xs text-[#718071]">Use a positive number to receive stock or a negative number to reduce it.</p>
              <div className="mt-4 space-y-4">
                <label className="block text-sm font-semibold">
                  Quantity change
                  <input type="number" step="1" value={delta} onChange={(event) => setDelta(event.target.value)} placeholder="e.g. 12 or -2" className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3" />
                </label>
                <label className="block text-sm font-semibold">
                  Reason
                  <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={250} placeholder="Received shipment, stock count…" className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3" />
                </label>
                <label className="block text-sm font-semibold">
                  Warehouse
                  <input required maxLength={80} value={warehouse} onChange={(event) => setWarehouse(event.target.value)} className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3" />
                </label>
              </div>
              <button disabled={busy} className="mt-5 rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Saving…" : "Save inventory changes"}
              </button>
            </form>
          </div>

          <section className="mt-5 overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
            <h2 className="border-b border-[#edf0ea] px-5 py-4 text-lg font-bold">Stock movement history</h2>
            {record.movements.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#fafbf8] text-xs uppercase text-[#718071]">
                    <tr><th className="px-5 py-3">Change</th><th className="px-5 py-3">Reason</th><th className="px-5 py-3">Recorded by</th><th className="px-5 py-3">Date</th></tr>
                  </thead>
                  <tbody>
                    {record.movements.map((movement) => (
                      <tr key={movement.id} className="border-t border-[#edf0ea]">
                        <td className={`px-5 py-4 font-bold ${movement.quantityDelta < 0 ? "text-[#9a4b43]" : "text-[#173f35]"}`}>
                          {movement.quantityDelta > 0 ? "+" : ""}{movement.quantityDelta}
                        </td>
                        <td className="px-5 py-4">{movement.reason}</td>
                        <td className="px-5 py-4 text-[#718071]">{movement.actorUserId ?? "System"}</td>
                        <td className="px-5 py-4 text-[#718071]">{new Date(movement.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="px-5 py-6 text-sm text-[#718071]">No stock movements have been recorded.</p>}
          </section>
        </>
      )}
    </div>
  );
}
