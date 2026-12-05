"use client";

import { useActionState } from "react";
import { registerAction, type AuthActionState } from "@/app/actions/customer-auth";
import { PasswordInput } from "@/components/auth/password-input";

const initialState: AuthActionState = { status: "idle" };

const inputClass = (hasError?: boolean) =>
  `mt-2 w-full rounded-xl border bg-white px-4 py-3 text-sm font-normal text-[#172117] outline-none transition focus:border-[#173f35] ${
    hasError ? "border-red-400 focus:border-red-600" : "border-[#cfd7cb]"
  }`;

export function RegisterForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, pending] = useActionState(registerAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={nextPath} />

      {state.status === "error" && state.message && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-[#354536]">
          First name
          <input
            name="firstName"
            autoComplete="given-name"
            required
            minLength={2}
            maxLength={60}
            defaultValue={state.values?.firstName ?? ""}
            aria-invalid={state.fieldErrors?.firstName ? "true" : undefined}
            className={inputClass(Boolean(state.fieldErrors?.firstName))}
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
            autoComplete="family-name"
            required
            minLength={2}
            maxLength={60}
            defaultValue={state.values?.lastName ?? ""}
            aria-invalid={state.fieldErrors?.lastName ? "true" : undefined}
            className={inputClass(Boolean(state.fieldErrors?.lastName))}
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
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={state.values?.email ?? ""}
          aria-invalid={state.fieldErrors?.email ? "true" : undefined}
          placeholder="you@example.com"
          className={inputClass(Boolean(state.fieldErrors?.email))}
        />
        {state.fieldErrors?.email && (
          <span className="mt-1.5 block text-xs font-normal text-red-600">
            {state.fieldErrors.email}
          </span>
        )}
      </label>

      <label className="block text-sm font-semibold text-[#354536]">
        Phone number <span className="font-normal text-[#718071]">(optional)</span>
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={30}
          defaultValue={state.values?.phone ?? ""}
          placeholder="+254 700 000 000"
          className={inputClass(Boolean(state.fieldErrors?.phone))}
        />
      </label>

      <div>
        <label htmlFor="register-password" className="block text-sm font-semibold text-[#354536]">
          Password
        </label>
        <PasswordInput
          id="register-password"
          name="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
          error={state.fieldErrors?.password}
        />
        <span className="mt-1.5 block text-xs text-[#718071]">
          Use at least 12 characters.
        </span>
        {state.fieldErrors?.password && (
          <span className="mt-1 block text-xs text-red-600">
            {state.fieldErrors.password}
          </span>
        )}
      </div>

      <div>
        <label htmlFor="register-confirm-password" className="block text-sm font-semibold text-[#354536]">
          Confirm password
        </label>
        <PasswordInput
          id="register-confirm-password"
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
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
