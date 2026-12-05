"use client";

import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type LocationSettings = {
  addressLine1: string;
  addressLine2: string;
  town: string;
  county: string;
  country: string;
  postalCode: string;
};

const defaults: LocationSettings = {
  addressLine1: "",
  addressLine2: "",
  town: "",
  county: "",
  country: "Kenya",
  postalCode: "",
};

const inputClass = "mt-2 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 outline-none focus:border-[#173f35]";

export default function StoreLocationSettingsPage() {
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/store-settings/admin/settings`, { headers: adminHeaders(false) })
      .then(async (response) => {
        const data = await response.json() as Partial<LocationSettings> & { message?: string | string[] };
        if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not load store location.");
        return data;
      })
      .then((data) => {
        if (active) setSettings({ ...defaults, ...data });
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load store location.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/store-settings/admin/settings`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not save store location.");
      setNotice("Store location saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save store location.");
    } finally {
      setBusy(false);
    }
  }

  function update<K extends keyof LocationSettings>(field: K, value: LocationSettings[K]) {
    setSettings((current) => ({ ...current, [field]: value }));
  }

  return (
    <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
      <div className="border-b border-[#edf0ea] pb-5">
        <h2 className="text-xl font-bold">Store location</h2>
        <p className="mt-1 text-sm text-[#718071]">Set the business address used for contact details and future fulfilment configuration.</p>
      </div>
      {loading ? (
        <p className="py-6 text-sm text-[#718071]">Loading location…</p>
      ) : (
        <form onSubmit={save} className="pt-5">
          <div className="grid gap-5 sm:grid-cols-2">
            {([
              ["addressLine1", "Address line 1"],
              ["addressLine2", "Address line 2"],
              ["town", "Town / city"],
              ["county", "County / region"],
              ["country", "Country"],
              ["postalCode", "Postal code"],
            ] as const).map(([field, label]) => (
              <label key={field} className="text-sm font-semibold">
                {label}
                <input
                  maxLength={field === "postalCode" ? 20 : 200}
                  value={settings[field]}
                  onChange={(event) => update(field, event.target.value)}
                  className={inputClass}
                />
              </label>
            ))}
          </div>
          {notice && <p role="status" className="mt-5 rounded-xl bg-[#edf1e9] px-4 py-3 text-sm">{notice}</p>}
          <div className="mt-6 flex justify-end">
            <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Saving…" : "Save location"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
