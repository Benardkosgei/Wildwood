"use client";

import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders, notifyStoreSettingsUpdated } from "@/lib/admin-api";

type SettingsForm = {
  storeName: string;
  storeTagline: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  currency: string;
  timezone: string;
};

const defaults: SettingsForm = {
  storeName: "Wildwood",
  storeTagline: "",
  contactEmail: "",
  contactPhone: "",
  whatsappNumber: "",
  currency: "KES",
  timezone: "Africa/Nairobi",
};

const inputClass = "mt-2 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 outline-none focus:border-[#173f35]";

export default function StoreSettingsPage() {
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/store-settings/admin/settings`, { headers: adminHeaders(false) })
      .then(async (response) => {
        const data = await response.json() as Partial<SettingsForm> & { message?: string | string[] };
        if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not load store settings.");
        return data;
      })
      .then((data) => {
        if (active) setSettings({ ...defaults, ...data });
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load store settings.");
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
      const data = await response.json() as Partial<SettingsForm> & { message?: string | string[] };
      if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not save settings.");
      setSettings({ ...defaults, ...data });
      notifyStoreSettingsUpdated();
      setNotice("General store settings saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  function update<K extends keyof SettingsForm>(field: K, value: SettingsForm[K]) {
    setSettings((current) => ({ ...current, [field]: value }));
  }

  return (
    <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
      <div className="border-b border-[#edf0ea] pb-5">
        <h2 className="text-xl font-bold">General store information</h2>
        <p className="mt-1 text-sm text-[#718071]">These details identify your store and provide customer contact information.</p>
      </div>
      {loading ? (
        <p className="py-6 text-sm text-[#718071]">Loading settings…</p>
      ) : (
        <form onSubmit={save} className="pt-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Store name
              <input required maxLength={100} value={settings.storeName} onChange={(event) => update("storeName", event.target.value)} className={inputClass} />
            </label>
            <label className="text-sm font-semibold">
              Store tagline
              <input maxLength={200} value={settings.storeTagline} onChange={(event) => update("storeTagline", event.target.value)} className={inputClass} />
            </label>
            <label className="text-sm font-semibold">
              Contact email
              <input type="email" value={settings.contactEmail} onChange={(event) => update("contactEmail", event.target.value)} className={inputClass} />
            </label>
            <label className="text-sm font-semibold">
              Contact phone
              <input type="tel" value={settings.contactPhone} onChange={(event) => update("contactPhone", event.target.value)} className={inputClass} />
            </label>
            <label className="text-sm font-semibold">
              WhatsApp number (country code and digits)
              <input
                type="tel"
                inputMode="numeric"
                pattern="[1-9][0-9]{7,14}"
                value={settings.whatsappNumber}
                onChange={(event) => update("whatsappNumber", event.target.value.replace(/\D/g, ""))}
                placeholder="254726726423"
                className={inputClass}
              />
            </label>
            <label className="text-sm font-semibold">
              Store currency (ISO 4217)
              <input
                required
                minLength={3}
                maxLength={3}
                pattern="[A-Z]{3}"
                value={settings.currency}
                onChange={(event) => update("currency", event.target.value.toUpperCase())}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">
              Time zone
              <input required maxLength={60} value={settings.timezone} onChange={(event) => update("timezone", event.target.value)} className={inputClass} placeholder="Africa/Nairobi" />
            </label>
          </div>
          {notice && <p role="status" className="mt-5 rounded-xl bg-[#edf1e9] px-4 py-3 text-sm">{notice}</p>}
          <div className="mt-6 flex justify-end">
            <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Saving…" : "Save general settings"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
