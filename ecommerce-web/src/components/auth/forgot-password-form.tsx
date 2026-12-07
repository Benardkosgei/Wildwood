"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { forgotPasswordAction, type AuthActionState } from "@/app/actions/customer-auth";
import { toast } from "@/lib/swal";

const initialState: AuthActionState = { status: "idle" };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialState);

  useEffect(() => {
    if (state.status === "error" && state.message) {
      void toast("error", "Could not send reset link", state.message);
    }
  }, [state.status, state.message]);

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-2xl border border-[#c9ddca] bg-[#f0f7ef] p-5 text-sm leading-6 text-[#315a43]">
        <h2 className="text-base font-bold">Check your inbox</h2>
        <p className="mt-2">{state.message}</p>
        <p className="mt-2 text-xs text-[#536154]">Reset links expire after 30 minutes for your security.</p>
        <Link href="/login" className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <label className="block text-sm font-semibold text-[#354536]">
        Email address
        <input
          name="email" type="email" autoComplete="email" required maxLength={254}
          defaultValue={state.values?.email ?? ""}
          aria-invalid={state.fieldErrors?.email ? "true" : undefined}
          placeholder="you@example.com"
          className={`mt-2 w-full rounded-xl border bg-white px-4 py-3 text-sm font-normal text-[#172117] outline-none transition focus:border-[#173f35] ${state.fieldErrors?.email ? "border-red-400 focus:border-red-600" : "border-[#cfd7cb]"}`}
        />
        {state.fieldErrors?.email && <span className="mt-1.5 block text-xs font-normal text-red-600">{state.fieldErrors.email}</span>}
      </label>
      <button type="submit" disabled={pending} className="mt-2 w-full rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70">
        {pending ? "Sending instructions..." : "Send reset link"}
      </button>
    </form>
  );
}
