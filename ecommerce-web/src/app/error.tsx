"use client";

import Link from "next/link";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[#f7f8f4] px-5 text-center text-[#172117]">
      <p className="text-sm font-bold uppercase tracking-[.16em] text-[#718071]">Error</p>
      <h1 className="mt-3 text-4xl font-bold">Something went wrong</h1>
      <p className="mt-4 text-[#647064]">{error.message || "An unexpected error occurred."}</p>
      <div className="mt-7 flex gap-4">
        <button onClick={reset} className="rounded-full border border-[#173f35] px-6 py-3 text-sm font-bold text-[#173f35] hover:bg-[#f2f5ee]">Try again</button>
        <Link href="/" className="rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white hover:bg-[#245b4d]">Go home</Link>
      </div>
    </main>
  );
}
