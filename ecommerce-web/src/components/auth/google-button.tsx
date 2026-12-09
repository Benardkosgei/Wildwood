"use client";

import { API_V1 } from "@/lib/api";

export function GoogleButton({ label = "Continue with Google", next }: { label?: string; next?: string }) {
  // Encode `next` into the OAuth state so it survives the Google round-trip.
  // Passport wraps our state in its own envelope on the callback.
  const state = next
    ? Buffer.from(JSON.stringify({ next })).toString("base64")
    : undefined;

  const url = new URL(`${API_V1}/auth/google`);
  if (state) url.searchParams.set("state", state);

  return (
    <a
      href={url.toString()}
      className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#dde3d8] bg-white px-4 py-3 text-sm font-semibold text-[#172117] transition hover:bg-[#f7f8f4] active:scale-[.98]"
    >
      {/* Google colour logo */}
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#4285F4" d="M43.6 20.5H42V20H24v8h11.3C33.9 32.7 29.4 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.5 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z"/>
        <path fill="#34A853" d="M6.3 14.7l6.6 4.8C14.6 15.5 19 12 24 12c3 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.5 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"/>
        <path fill="#FBBC05" d="M24 44c5.2 0 10-1.8 13.7-4.7l-6.3-5.2C29.5 35.6 26.9 36 24 36c-5.4 0-9.9-3.3-11.3-7.9l-6.6 4.8C9.5 39.5 16.3 44 24 44z"/>
        <path fill="#EA4335" d="M43.6 20.5H42V20H24v8h11.3c-.7 2-2 3.7-3.7 4.9l6.3 5.2C41.6 35.1 44 30 44 24c0-1.2-.1-2.4-.4-3.5z"/>
      </svg>
      {label}
    </a>
  );
}
