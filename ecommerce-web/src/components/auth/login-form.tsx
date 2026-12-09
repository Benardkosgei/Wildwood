"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { loginAction, type AuthActionState } from "@/app/actions/customer-auth";
import { PasswordInput } from "@/components/auth/password-input";
import { GoogleButton } from "@/components/auth/google-button";
import { toast } from "@/lib/swal";

const initialState: AuthActionState = { status: "idle" };

export function LoginForm({ nextPath, loggedOut = false, googleError = false }: { nextPath: string; loggedOut?: boolean; googleError?: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  useEffect(() => {
    if (state.status === "error" && state.message) {
      void toast("error", "Sign in failed", state.message);
    }
  }, [state.status, state.message]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={nextPath} />

      {googleError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Google sign-in failed. Please try again or sign in with your email and password.
        </p>
      )}

      {loggedOut && state.status !== "error" && (
        <p role="status" className="rounded-xl border border-[#c9ddca] bg-[#f0f7ef] px-4 py-3 text-sm text-[#315a43]">
          You have been signed out.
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
          <span className="mt-1.5 block text-xs font-normal text-red-600">{state.fieldErrors.email}</span>
        )}
      </label>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="login-password" className="text-sm font-semibold text-[#354536]">Password</label>
          <Link href="/forgot-password" className="text-xs font-semibold text-[#173f35] underline-offset-4 hover:underline">Forgot password?</Link>
        </div>
        <PasswordInput id="login-password" name="password" autoComplete="current-password" required error={state.fieldErrors?.password} />
        {state.fieldErrors?.password && (
          <span className="mt-1.5 block text-xs font-normal text-red-600">{state.fieldErrors.password}</span>
        )}
      </div>

      <button type="submit" disabled={pending} className="mt-2 w-full rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70">
        {pending ? "Signing in..." : "Sign in"}
      </button>

      <div className="relative my-2 flex items-center gap-3">
        <span className="h-px flex-1 bg-[#edf0ea]" />
        <span className="text-xs font-medium text-[#9aaa9a]">or</span>
        <span className="h-px flex-1 bg-[#edf0ea]" />
      </div>

      <GoogleButton label="Continue with Google" next={nextPath} />
    </form>
  );
}
