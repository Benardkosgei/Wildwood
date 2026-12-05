"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type AuthActionState } from "@/app/actions/customer-auth";
import { PasswordInput } from "@/components/auth/password-input";

const initialState: AuthActionState = { status: "idle" };

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);

  if (!token) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm leading-6 text-red-800">
        <p className="font-bold">Reset link missing or invalid</p>
        <p className="mt-1">Please request a new password reset link to continue.</p>
        <Link
          href="/forgot-password"
          className="mt-4 inline-flex rounded-full bg-[#173f35] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#245b4d]"
        >
          Request new reset link
        </Link>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div
        role="status"
        className="rounded-2xl border border-[#c9ddca] bg-[#f0f7ef] p-5 text-sm leading-6 text-[#315a43]"
      >
        <h2 className="text-base font-bold">Password updated</h2>
        <p className="mt-2">{state.message}</p>
        <Link
          href="/login"
          className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]"
        >
          Sign in with new password
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && state.message && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <p>{state.message}</p>
          <Link href="/forgot-password" className="mt-2 inline-block text-xs font-bold underline">
            Request a new reset link
          </Link>
        </div>
      )}

      <div>
        <label htmlFor="reset-new-password" className="block text-sm font-semibold text-[#354536]">
          New password
        </label>
        <PasswordInput
          id="reset-new-password"
          name="newPassword"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
          error={state.fieldErrors?.newPassword}
        />
        <span className="mt-1.5 block text-xs text-[#718071]">
          Use at least 12 characters.
        </span>
        {state.fieldErrors?.newPassword && (
          <span className="mt-1 block text-xs text-red-600">
            {state.fieldErrors.newPassword}
          </span>
        )}
      </div>

      <div>
        <label htmlFor="reset-confirm-password" className="block text-sm font-semibold text-[#354536]">
          Confirm new password
        </label>
        <PasswordInput
          id="reset-confirm-password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
          error={state.fieldErrors?.confirmPassword}
        />
        {state.fieldErrors?.confirmPassword && (
          <span className="mt-1.5 block text-xs text-red-600">
            {state.fieldErrors.confirmPassword}
          </span>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="mt-2 w-full rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Updating password..." : "Reset password"}
      </button>
    </form>
  );
}
