"use client";

import { useActionState, useEffect, useState } from "react";
import { addSavedItemAction, removeSavedItemAction, sendCustomerSupportAction } from "@/app/actions/customer-account";
import type { AuthActionState } from "@/app/actions/customer-auth";

const initialState: AuthActionState = { status: "idle" };

export function CustomerSupportForm() {
  const [state, action, pending] = useActionState(sendCustomerSupportAction, initialState);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-semibold">Subject
        <input name="subject" required minLength={3} maxLength={120} placeholder="How can we help?" className="mt-2 w-full rounded-xl border border-[#cfd7cb] px-4 py-3 text-sm font-normal outline-none focus:border-[#173f35]" />
        {state.fieldErrors?.subject && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.subject}</span>}
      </label>
      <label className="block text-sm font-semibold">Message
        <textarea name="message" required minLength={10} maxLength={5000} rows={7} placeholder="Tell us what you need help with…" className="mt-2 w-full resize-y rounded-xl border border-[#cfd7cb] px-4 py-3 text-sm font-normal outline-none focus:border-[#173f35]" />
        {state.fieldErrors?.message && <span className="mt-1 block text-xs text-red-600">{state.fieldErrors.message}</span>}
      </label>
      {state.message && <p role={state.status === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${state.status === "error" ? "bg-red-50 text-red-700" : "bg-[#edf1e9] text-[#315a43]"}`}>{state.message}</p>}
      <div className="flex justify-end"><button type="submit" disabled={pending} className="rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{pending ? "Sending…" : "Send message"}</button></div>
    </form>
  );
}

export function RemoveSavedItemButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(removeSavedItemAction, initialState);
  useEffect(() => { if (state.status === "success") window.dispatchEvent(new Event("wildwood-saved-items-updated")); }, [state.status, state.message]);
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="text-sm font-bold text-[#9a4b43] underline underline-offset-2 disabled:opacity-60">{pending ? "Removing…" : "Remove saved item"}</button>
      {state.message && <span className="ml-3 text-xs text-[#718071]">{state.message}</span>}
    </form>
  );
}

export function SaveProductButton({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(addSavedItemAction, initialState);
  useEffect(() => { if (state.status === "success") window.dispatchEvent(new Event("wildwood-saved-items-updated")); }, [state.status, state.message]);
  return (
    <form action={action} className="inline-flex flex-col items-start">
      <input type="hidden" name="productId" value={productId} />
      <button type="submit" disabled={pending || state.status === "success"} className="rounded-full border border-[#cfd7cb] px-4 py-2 text-sm font-bold text-[#173f35] transition hover:bg-[#f2f5ee] disabled:opacity-60">{pending ? "Saving…" : state.status === "success" ? "Saved" : "Save item"}</button>
      {state.message && <span role={state.status === "error" ? "alert" : "status"} className="mt-1 text-xs text-[#718071]">{state.message}</span>}
    </form>
  );
}

export function CouponCopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(code).then(() => {
          setCopied(true);
        });
      }}
      className="rounded-full border border-[#cfd7cb] px-4 py-2 text-sm font-bold text-[#173f35] transition hover:bg-[#f2f5ee]"
    >
      {copied ? "Copied" : "Copy code"}
    </button>
  );
}
