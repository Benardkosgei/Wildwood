"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Coupon = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minimumTotal: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
};

type CouponForm = Omit<Coupon, "id" | "discountValue" | "minimumTotal" | "startsAt" | "expiresAt"> & {
  discountValue: string;
  minimumTotal: string;
  startsAt: string;
  expiresAt: string;
};

const emptyForm: CouponForm = {
  code: "",
  title: "",
  description: "",
  discountType: "PERCENTAGE",
  discountValue: "",
  minimumTotal: "",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

const inputClass = "mt-1.5 w-full rounded-xl border border-[#dfe4dc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#173f35]";

function dateInputValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function apiError(data: { message?: string | string[] }, fallback: string) {
  return Array.isArray(data.message) ? data.message.join(", ") : data.message ?? fallback;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState<CouponForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_V1}/coupons`, { headers: adminHeaders(false), cache: "no-store" });
      const data = await response.json() as Coupon[] | { message?: string | string[] };
      if (!response.ok || !Array.isArray(data)) throw new Error(apiError(data as { message?: string | string[] }, "Could not load coupons."));
      setCoupons(data);
    } catch (reason) {
      setError(true);
      setNotice(reason instanceof Error ? reason.message : "Could not load coupons.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCoupons(); }, [loadCoupons]);

  function startEdit(coupon: Coupon) {
    setEditingId(coupon.id);
    setForm({
      ...coupon,
      description: coupon.description ?? "",
      discountValue: coupon.discountValue,
      minimumTotal: coupon.minimumTotal ?? "",
      startsAt: dateInputValue(coupon.startsAt),
      expiresAt: dateInputValue(coupon.expiresAt),
    });
    setNotice("");
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function saveCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError(false);
    const payload = {
      ...form,
      code: form.code.trim().toUpperCase(),
      title: form.title.trim(),
      description: form.description?.trim() || null,
      discountValue: Number(form.discountValue),
      minimumTotal: form.minimumTotal ? Number(form.minimumTotal) : null,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    };
    try {
      const response = await fetch(`${API_V1}/coupons${editingId ? `/${editingId}` : ""}`, {
        method: editingId ? "PATCH" : "POST",
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) throw new Error(apiError(data, "Could not save coupon."));
      resetForm();
      setNotice(editingId ? "Coupon updated." : "Coupon created.");
      await loadCoupons();
    } catch (reason) {
      setError(true);
      setNotice(reason instanceof Error ? reason.message : "Could not save coupon.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteCoupon(coupon: Coupon) {
    if (!window.confirm(`Delete coupon ${coupon.code}?`)) return;
    setBusy(true);
    try {
      const response = await fetch(`${API_V1}/coupons/${coupon.id}`, { method: "DELETE", headers: adminHeaders(false) });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) throw new Error(apiError(data, "Could not delete coupon."));
      setNotice("Coupon deleted.");
      setError(false);
      await loadCoupons();
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "Could not delete coupon.");
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header><p className="text-xs font-bold uppercase tracking-[.14em] text-[#718071]">Store offers</p><h1 className="mt-1 text-3xl font-bold">Coupons</h1><p className="mt-2 text-sm text-[#718071]">Create and manage coupon codes shown to customers.</p></header>
      <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
        <h2 className="text-lg font-bold">{editingId ? "Edit coupon" : "Create coupon"}</h2>
        <form onSubmit={saveCoupon} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Code<input required maxLength={40} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} className={inputClass} placeholder="OUTSIDE10" /></label>
          <label className="text-sm font-semibold">Offer title<input required maxLength={100} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="10% off your order" /></label>
          <label className="text-sm font-semibold">Discount type<select value={form.discountType} onChange={(event) => setForm({ ...form, discountType: event.target.value as CouponForm["discountType"] })} className={inputClass}><option value="PERCENTAGE">Percentage</option><option value="FIXED">Fixed amount (KES)</option></select></label>
          <label className="text-sm font-semibold">Discount value<input required type="number" min="0.01" step="0.01" max={form.discountType === "PERCENTAGE" ? 100 : undefined} value={form.discountValue} onChange={(event) => setForm({ ...form, discountValue: event.target.value })} className={inputClass} /></label>
          <label className="text-sm font-semibold">Minimum order total (KES)<input type="number" min="0" step="0.01" value={form.minimumTotal} onChange={(event) => setForm({ ...form, minimumTotal: event.target.value })} className={inputClass} /></label>
          <label className="text-sm font-semibold">Starts at<input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} className={inputClass} /></label>
          <label className="text-sm font-semibold">Expires at<input type="datetime-local" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} className={inputClass} /></label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} className="h-4 w-4 accent-[#173f35]" />Active for customers</label>
          <label className="text-sm font-semibold sm:col-span-2">Description<textarea maxLength={500} rows={2} value={form.description ?? ""} onChange={(event) => setForm({ ...form, description: event.target.value })} className={inputClass} /></label>
          {notice && <p role={error ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm sm:col-span-2 ${error ? "bg-red-50 text-red-700" : "bg-[#edf1e9] text-[#315a43]"}`}>{notice}</p>}
          <div className="flex justify-end gap-3 sm:col-span-2">{editingId && <button type="button" onClick={resetForm} className="rounded-full border border-[#cfd7cb] px-5 py-3 text-sm font-bold">Cancel edit</button>}<button type="submit" disabled={busy} className="rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? "Saving…" : editingId ? "Save changes" : "Create coupon"}</button></div>
        </form>
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#dfe4dc] bg-white">
        <div className="border-b border-[#edf0ea] px-5 py-4"><h2 className="font-bold">All coupons</h2></div>
        {loading ? <p className="p-5 text-sm text-[#718071]">Loading coupons…</p> : coupons.length ? <div className="divide-y divide-[#edf0ea]">{coupons.map((coupon) => <article key={coupon.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{coupon.title}</h3><code className="rounded bg-[#edf1e9] px-2 py-1 text-xs font-bold text-[#173f35]">{coupon.code}</code><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${coupon.isActive ? "bg-[#edf1e9] text-[#315a43]" : "bg-gray-100 text-gray-600"}`}>{coupon.isActive ? "Active" : "Inactive"}</span></div><p className="mt-1 text-sm text-[#718071]">{coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}% off` : `KES ${coupon.discountValue} off`}{coupon.minimumTotal ? ` · Min. KES ${coupon.minimumTotal}` : ""}</p></div><div className="flex gap-4"><button type="button" disabled={busy} onClick={() => startEdit(coupon)} className="text-sm font-bold text-[#173f35] underline underline-offset-2">Edit</button><button type="button" disabled={busy} onClick={() => void deleteCoupon(coupon)} className="text-sm font-bold text-[#9a4b43] underline underline-offset-2">Delete</button></div></article>)}</div> : <p className="p-5 text-sm text-[#718071]">No coupons have been created.</p>}
      </section>
    </div>
  );
}
