"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Trash2, Plus } from "lucide-react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";
import { toast } from "@/lib/swal";

type ShippingZone = {
  name: string;
  counties: string[];
  fee: number;
  freeThreshold?: number;
};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#dfe4dc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#173f35]";

function emptyZone(): ShippingZone {
  return { name: "", counties: [], fee: 0 };
}

export default function AdminShippingSettingsPage() {
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_V1}/shipping/config`, {
        headers: adminHeaders(false),
        cache: "no-store",
      });
      const data = (await response.json()) as ShippingZone[] | { message?: string | string[] };
      if (!response.ok || !Array.isArray(data)) {
        const msg = (data as { message?: string | string[] }).message;
        throw new Error(Array.isArray(msg) ? msg.join(", ") : (msg ?? "Could not load shipping config."));
      }
      setZones(data);
    } catch (reason) {
      void toast("error", "Could not load shipping config", reason instanceof Error ? reason.message : undefined);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function updateZone(index: number, patch: Partial<ShippingZone>) {
    setZones((prev) => prev.map((z, i) => (i === index ? { ...z, ...patch } : z)));
  }

  function removeZone(index: number) {
    setZones((prev) => prev.filter((_, i) => i !== index));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch(`${API_V1}/shipping/config`, { method: "PATCH", headers: adminHeaders(), body: JSON.stringify({ zones }) });
      const data = (await response.json()) as ShippingZone[] | { message?: string | string[] };
      if (!response.ok) {
        const msg = (data as { message?: string | string[] }).message;
        throw new Error(Array.isArray(msg) ? msg.join(", ") : (msg ?? "Could not save shipping config."));
      }
      void toast("success", "Shipping zones saved");
    } catch (reason) {
      void toast("error", "Could not save", reason instanceof Error ? reason.message : undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
      <div className="border-b border-[#edf0ea] pb-5">
        <h2 className="text-xl font-bold">Shipping zones</h2>
        <p className="mt-1 text-sm text-[#718071]">
          Define shipping fees per county. Orders to counties not listed use the{" "}
          <code className="rounded bg-[#f4f6f2] px-1 text-xs">DEFAULT_SHIPPING_FEE</code> environment variable.
        </p>
      </div>

      {loading ? (
        <p className="py-6 text-sm text-[#718071]">Loading shipping zones…</p>
      ) : (
        <form onSubmit={save} className="pt-5 space-y-4">
          {zones.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#ccd4c8] p-4 text-sm text-[#718071]">
              No zones defined. All orders use the default shipping fee.
            </p>
          )}

          {zones.map((zone, index) => (
            <div
              key={index}
              className="rounded-2xl border border-[#dfe4dc] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-[#172117]">Zone {index + 1}</h3>
                <button
                  type="button"
                  onClick={() => removeZone(index)}
                  className="rounded-lg p-1.5 text-[#9a4b43] hover:bg-red-50"
                  aria-label={`Remove zone ${index + 1}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-semibold">
                  Zone name
                  <input
                    required
                    maxLength={80}
                    value={zone.name}
                    onChange={(e) => updateZone(index, { name: e.target.value })}
                    placeholder="e.g. Nairobi Metro"
                    className={inputClass}
                  />
                </label>

                <label className="text-sm font-semibold">
                  Shipping fee (KES)
                  <input
                    required
                    type="number"
                    min={0}
                    step={1}
                    value={zone.fee}
                    onChange={(e) => updateZone(index, { fee: Number(e.target.value) })}
                    className={inputClass}
                  />
                </label>

                <label className="text-sm font-semibold">
                  Free shipping threshold (KES){" "}
                  <span className="font-normal text-[#718071]">(optional)</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={zone.freeThreshold ?? ""}
                    onChange={(e) =>
                      updateZone(index, {
                        freeThreshold: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="Leave blank to disable"
                    className={inputClass}
                  />
                </label>

                <label className="text-sm font-semibold sm:col-span-2">
                  Counties covered{" "}
                  <span className="font-normal text-[#718071]">(comma-separated)</span>
                  <input
                    required
                    value={zone.counties.join(", ")}
                    onChange={(e) =>
                      updateZone(index, {
                        counties: e.target.value.split(",").map((c) => c.trim()).filter(Boolean),
                      })
                    }
                    placeholder="Nairobi, Kiambu, Machakos"
                    className={inputClass}
                  />
                </label>
              </div>
            </div>
          ))}

          <button type="button" onClick={() => setZones((prev) => [...prev, emptyZone()])} className="flex items-center gap-2 rounded-xl border border-dashed border-[#ccd4c8] px-4 py-3 text-sm font-semibold text-[#718071] hover:border-[#173f35] hover:text-[#173f35]">
            <Plus size={16} />
            Add shipping zone
          </button>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save shipping zones"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
