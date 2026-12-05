"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type CustomerForm = {
  firstName: string;
  lastName: string;
  phone: string;
  status: "ACTIVE" | "INACTIVE" | "LOCKED";
  email: string;
};

export default function EditCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<CustomerForm>({ firstName: "", lastName: "", phone: "", status: "ACTIVE", email: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadCustomer() {
      try {
        const response = await fetch(`${API_V1}/customers/${id}`, { headers: adminHeaders(false) });
        if (!response.ok) {
          const result = await response.json() as { message?: string | string[] };
          throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not load customer.");
        }
        const customer = await response.json() as {
          firstName: string | null;
          lastName: string | null;
          user: { email: string; phone: string | null; status: CustomerForm["status"] };
        };
        if (active) {
          setForm({
            firstName: customer.firstName ?? "",
            lastName: customer.lastName ?? "",
            phone: customer.user.phone ?? "",
            status: customer.user.status,
            email: customer.user.email,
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/customers/${id}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          status: form.status,
        }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string | string[] };
        throw new Error(Array.isArray(result.message) ? result.message.join(", ") : result.message ?? "Could not save customer.");
      }
      router.push(`/admin/customers/${id}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save customer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[900px] px-5 py-8 lg:px-8">
      <Link href={`/admin/customers/${id}`} className="text-sm font-semibold text-[#536154] hover:underline">← Back to customer</Link>
      <p className="mt-4 text-sm font-bold text-[#718071]">Customer account</p>
      <h1 className="mt-1 text-3xl font-bold">Edit customer</h1>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading customer…</p>
      ) : (
        <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              ["firstName", "First name"],
              ["lastName", "Last name"],
              ["phone", "Phone number"],
            ] as const).map(([field, label]) => (
              <label key={field} className="text-sm font-semibold">
                {label}
                <input
                  type="text"
                  maxLength={field === "phone" ? 20 : 100}
                  value={form[field]}
                  onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3"
                />
              </label>
            ))}
            <label className="text-sm font-semibold">
              Email
              <input value={form.email} readOnly className="mt-2 w-full rounded-xl border border-[#dfe4dc] bg-[#f7f8f4] px-4 py-3 text-[#718071]" />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">
              Account status
              <select
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as CustomerForm["status"] }))}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="LOCKED">Locked</option>
              </select>
            </label>
          </div>
          {notice && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Link href={`/admin/customers/${id}`} className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold">Cancel</Link>
            <button disabled={busy} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
