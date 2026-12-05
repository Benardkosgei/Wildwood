"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  updateProfileAction,
  type AuthActionState,
} from "@/app/actions/customer-auth";
import { PasswordInput } from "@/components/auth/password-input";
import type { CustomerProfile } from "@/lib/auth-dal";

const initialState: AuthActionState = { status: "idle" };

const inputClass =
  "mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 text-sm font-normal text-[#172117] outline-none transition focus:border-[#173f35]";

export function ProfileSettingsForm({ customer }: { customer: CustomerProfile }) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`rounded-xl px-4 py-3 text-sm ${
            state.status === "error"
              ? "bg-red-50 text-red-700"
              : "border border-[#c9ddca] bg-[#f0f7ef] text-[#315a43]"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-[#354536]">
          First name
          <input
            name="firstName"
            required
            minLength={2}
            maxLength={60}
            defaultValue={customer.firstName ?? ""}
            className={inputClass}
          />
          {state.fieldErrors?.firstName && (
            <span className="mt-1.5 block text-xs font-normal text-red-600">
              {state.fieldErrors.firstName}
            </span>
          )}
        </label>

        <label className="block text-sm font-semibold text-[#354536]">
          Last name
          <input
            name="lastName"
            required
            minLength={2}
            maxLength={60}
            defaultValue={customer.lastName ?? ""}
            className={inputClass}
          />
          {state.fieldErrors?.lastName && (
            <span className="mt-1.5 block text-xs font-normal text-red-600">
              {state.fieldErrors.lastName}
            </span>
          )}
        </label>
      </div>

      <label className="block text-sm font-semibold text-[#354536]">
        Email address
        <input
          type="email"
          disabled
          value={customer.email}
          className="mt-2 w-full cursor-not-allowed rounded-xl border border-[#e5e9e2] bg-[#f7f8f4] px-4 py-3 text-sm font-normal text-[#718071]"
        />
      </label>

      <label className="block text-sm font-semibold text-[#354536]">
        Phone number
        <input
          name="phone"
          type="tel"
          maxLength={30}
          defaultValue={customer.phone ?? ""}
          placeholder="+254 700 000 000"
          className={inputClass}
        />
      </label>

      <div className="pt-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Saving..." : "Save details"}
        </button>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`rounded-xl px-4 py-3 text-sm ${
            state.status === "error"
              ? "bg-red-50 text-red-700"
              : "border border-[#c9ddca] bg-[#f0f7ef] text-[#315a43]"
          }`}
        >
          {state.message}
        </p>
      )}

      <div>
        <label htmlFor="account-current-password" className="block text-sm font-semibold text-[#354536]">
          Current password
        </label>
        <PasswordInput
          id="account-current-password"
          name="currentPassword"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.currentPassword}
        />
        {state.fieldErrors?.currentPassword && (
          <span className="mt-1.5 block text-xs text-red-600">
            {state.fieldErrors.currentPassword}
          </span>
        )}
      </div>

      <div>
        <label htmlFor="account-new-password" className="block text-sm font-semibold text-[#354536]">
          New password
        </label>
        <PasswordInput
          id="account-new-password"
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
        <label htmlFor="account-confirm-password" className="block text-sm font-semibold text-[#354536]">
          Confirm new password
        </label>
        <PasswordInput
          id="account-confirm-password"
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

      <div className="pt-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full border border-[#173f35] px-6 py-3 text-sm font-bold text-[#173f35] transition hover:bg-[#173f35] hover:text-white disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Updating password..." : "Update password"}
        </button>
      </div>
    </form>
  );
}
