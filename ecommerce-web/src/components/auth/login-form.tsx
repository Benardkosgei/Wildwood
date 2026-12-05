"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthActionState } from "@/app/actions/customer-auth";
import { PasswordInput } from "@/components/auth/password-input";

const initialState: AuthActionState = { status: "idle" };

export function LoginForm({
  nextPath,
  loggedOut = false,
}: {
  nextPath: string;
  loggedOut?: boolean;
}) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={nextPath} />

      {loggedOut && state.status !== "error" && (
        <p role="status" className="rounded-xl border border-[#c9ddca] bg-[#f0f7ef] px-4 py-3 text-sm text-[#315a43]">
          You have been signed out.
        </p>
      )}

      {state.status === "error" && state.message && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <label className="block text-sm font-semibold text-[#354536]">
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email ?? ""}
          aria-invalid={state.fieldErrors?.email ? "true" : undefined}
          placeholder="you@example.com"
          className={`mt-2 w-full rounded-xl border bg-white px-4 py-3 text-sm font-normal text-[#172117] outline-none transition focus:border-[#173f35] ${
            state.fieldErrors?.email ? "border-red-400 focus:border-red-600" : "border-[#cfd7cb]"
          }`}
        />
        {state.fieldErrors?.email && (
          <span className="mt-1.5 block text-xs font-normal text-red-600">
            {state.fieldErrors.email}
          </span>
        )}
      </label>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="login-password" className="text-sm font-semibold text-[#354536]">
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-[#173f35] underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="login-password"
          name="password"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
        {state.fieldErrors?.password && (
          <span className="mt-1.5 block text-xs font-normal text-red-600">
            {state.fieldErrors.password}
          </span>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="mt-2 w-full rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
