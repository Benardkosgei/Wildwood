import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[#f7f8f4] px-5 text-center text-[#172117]">
      <p className="text-sm font-bold uppercase tracking-[.16em] text-[#718071]">404</p>
      <h1 className="mt-3 text-4xl font-bold">Page not found</h1>
      <p className="mt-4 text-[#647064]">The page you are looking for does not exist or has been moved.</p>
      <Link href="/" className="mt-7 inline-block rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white hover:bg-[#245b4d]">Go home</Link>
    </main>
  );
}
