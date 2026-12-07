"use client";

import { useActionState, useEffect, useState } from "react";
import { removeCustomerAddressAction, saveCustomerAddressAction } from "@/app/actions/customer-account";
import type { CustomerAddress } from "@/lib/auth-dal";
import type { AuthActionState } from "@/app/actions/customer-auth";
import { toast } from "@/lib/swal";

const initialState: AuthActionState = { status: "idle" };
const inputClass = "mt-1.5 w-full rounded-xl border border-[#cfd7cb] bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#173f35]";

function AddressForm({ address, onCancel }: { address?: CustomerAddress; onCancel?: () => void }) {
  const [state, action, pending] = useActionState(saveCustomerAddressAction, initialState);

  useEffect(() => {
    if (state.status === "success") void toast("success", "Address saved");
    if (state.status === "error")   void toast("error",   "Could not save address", state.message);
  }, [state.status, state.message]);

  return (
    <form action={action} className="space-y-4">
      {address && <input type="hidden" name="id" value={address.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Address type
          <select name="type" defaultValue={address?.type ?? "SHIPPING"} className={inputClass}>
            <option value="SHIPPING">Shipping</option><option value="BILLING">Billing</option>
          </select>
        </label>
        <label className="text-sm font-semibold">Recipient name
          <input name="recipient" required minLength={2} maxLength={120} defaultValue={address?.recipient ?? ""} className={inputClass} />
          {state.fieldErrors?.recipient && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.recipient}</span>}
        </label>
        <label className="text-sm font-semibold">Phone number
          <input name="phone" required type="tel" minLength={7} maxLength={30} defaultValue={address?.phone ?? ""} className={inputClass} />
          {state.fieldErrors?.phone && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.phone}</span>}
        </label>
        <label className="text-sm font-semibold">Address line 1
          <input name="line1" required minLength={2} maxLength={200} defaultValue={address?.line1 ?? ""} className={inputClass} />
          {state.fieldErrors?.line1 && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.line1}</span>}
        </label>
        <label className="text-sm font-semibold">Address line 2
          <input name="line2" maxLength={200} defaultValue={address?.line2 ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-semibold">County
          <input name="county" required minLength={2} maxLength={100} defaultValue={address?.county ?? ""} className={inputClass} />
          {state.fieldErrors?.county && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.county}</span>}
        </label>
        <label className="text-sm font-semibold">Town or city
          <input name="town" required minLength={2} maxLength={100} defaultValue={address?.town ?? ""} className={inputClass} />
          {state.fieldErrors?.town && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.town}</span>}
        </label>
        <label className="text-sm font-semibold">Estate or area
          <input name="estate" maxLength={100} defaultValue={address?.estate ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-semibold">Postal code
          <input name="postalCode" maxLength={20} defaultValue={address?.postalCode ?? ""} className={inputClass} />
        </label>
      </div>
      <label className="inline-flex items-center gap-2 text-sm font-medium text-[#536154]">
        <input name="isDefault" type="checkbox" defaultChecked={address?.isDefault ?? false} className="h-4 w-4 accent-[#173f35]" />
        Set as default address
      </label>
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" onClick={onCancel} className="rounded-full border border-[#cfd7cb] px-4 py-2.5 text-sm font-bold">Cancel</button>}
        <button type="submit" disabled={pending} className="rounded-full bg-[#173f35] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{pending ? "Saving…" : address ? "Save changes" : "Save address"}</button>
      </div>
    </form>
  );
}

function RemoveAddressButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(removeCustomerAddressAction, initialState);

  useEffect(() => {
    if (state.status === "success") void toast("success", "Address removed");
    if (state.status === "error")   void toast("error",   "Could not remove", state.message);
  }, [state.status, state.message]);

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="text-sm font-bold text-[#9a4b43] underline underline-offset-2 disabled:opacity-60">
        {pending ? "Removing…" : "Remove"}
      </button>
    </form>
  );
}

export function AddressBook({ addresses }: { addresses: CustomerAddress[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      {addresses.map((address) => (
        <article key={address.id} className="rounded border border-[#dfe4dc] bg-white p-5">
          {editing === address.id ? <AddressForm address={address} onCancel={() => setEditing(null)} /> : (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold">{address.recipient}</h2>
                  <span className="rounded-full bg-[#edf1e9] px-2.5 py-1 text-xs font-bold text-[#315a43]">{address.type === "SHIPPING" ? "Shipping" : "Billing"}</span>
                  {address.isDefault && <span className="rounded-full bg-[#173f35] px-2.5 py-1 text-xs font-bold text-white">Default</span>}
                </div>
                <p className="mt-2 text-sm leading-6 text-[#536154]">{address.line1}{address.line2 ? `, ${address.line2}` : ""}{address.estate ? `, ${address.estate}` : ""}<br />{address.town}, {address.county}{address.postalCode ? ` ${address.postalCode}` : ""}<br />{address.phone}</p>
              </div>
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => setEditing(address.id)} className="text-sm font-bold text-[#173f35] underline underline-offset-2">Edit</button>
                <RemoveAddressButton id={address.id} />
              </div>
            </div>
          )}
        </article>
      ))}
      {adding ? <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5"><h2 className="mb-4 text-lg font-bold">Add an address</h2><AddressForm onCancel={() => setAdding(false)} /></section> : (
        <button type="button" onClick={() => setAdding(true)} className="rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white">Add new address</button>
      )}
    </div>
  );
}
