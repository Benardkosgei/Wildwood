"use client";

import { useActionState, useEffect, useState } from "react";
import { addSavedItemAction, removeSavedItemAction, sendCustomerSupportAction } from "@/app/actions/customer-account";
import type { AuthActionState } from "@/app/actions/customer-auth";
import { toast } from "@/lib/swal";

const initialState: AuthActionState = { status: "idle" };

export function CustomerSupportForm() {
  const [state, action, pending] = useActionState(sendCustomerSupportAction, initialState);

  useEffect(() => {
    if (state.status === "success") void toast("success", "Message sent", state.message);
    if (state.status === "error")   void toast("error",   "Could not send message", state.message);
  }, [state.status, state.message]);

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
      <div className="flex justify-end">
        <button type="submit" disabled={pending} className="rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
          {pending ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}

export function RemoveSavedItemButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(removeSavedItemAction, initialState);
  useEffect(() => {
    if (state.status === "success") window.dispatchEvent(new Event("wildwood-saved-items-updated"));
    if (state.status === "success") void toast("success", "Item removed", "Removed from your saved items.");
    if (state.status === "error")   void toast("error",   "Could not remove", state.message);
  }, [state.status, state.message]);
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className="text-sm font-bold text-[#9a4b43] underline underline-offset-2 disabled:opacity-60">
        {pending ? "Removing…" : "Remove saved item"}
      </button>
    </form>
  );
}

export function SaveProductButton({ productId, icon = false }: { productId: string; icon?: boolean }) {
  const [state, action, pending] = useActionState(addSavedItemAction, initialState);
  useEffect(() => { if (state.status === "success") window.dispatchEvent(new Event("wildwood-saved-items-updated")); }, [state.status, state.message]);

  if (icon) {
    const saved = state.status === "success";
    return (
      <form action={action}>
        <input type="hidden" name="productId" value={productId} />
        <button
          type="submit"
          disabled={pending || saved}
          aria-label={saved ? "Saved to wishlist" : "Save item to wishlist"}
          title={saved ? "Saved" : "Save for later"}
          className={[
            "grid h-9 w-9 place-items-center rounded-full backdrop-blur-sm transition",
            saved
              ? "bg-white text-[#b94040] shadow"
              : "bg-white/80 text-[#536154] shadow hover:bg-white hover:text-[#b94040]",
            pending ? "opacity-60 cursor-wait" : "",
          ].join(" ")}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-4 w-4"
            fill={saved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      </form>
    );
  }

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
