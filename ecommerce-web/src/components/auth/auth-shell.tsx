import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { API_URL, API_V1 } from "@/lib/api";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

async function getStoreBrand(): Promise<{ storeName: string; logoUrl: string | null }> {
  try {
    const response = await fetch(`${API_V1}/store-settings/public`, {
      next: { revalidate: 300 },
    });
    if (!response.ok) return { storeName: "Wildwood", logoUrl: null };
    const data = await response.json() as { storeName?: string; logoUrl?: string | null };
    return {
      storeName: data.storeName || "Wildwood",
      logoUrl: data.logoUrl ?? null,
    };
  } catch {
    return { storeName: "Wildwood", logoUrl: null };
  }
}

export async function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthShellProps) {
  const { storeName, logoUrl } = await getStoreBrand();
  const resolvedLogoUrl = logoUrl
    ? (logoUrl.startsWith("http") ? logoUrl : `${API_URL}${logoUrl}`)
    : null;

  return (
    <main className="flex flex-1 items-center justify-center bg-[#f0f3ed] px-5 py-10 text-[#172117] sm:py-16">
      <div className="w-full max-w-[420px]">
        <div className="rounded-[24px] border border-[#dfe4dc] bg-white shadow-[0_8px_40px_rgba(23,63,53,.10)]">

          {/* Logo / brand — top of card */}
          <div className="flex justify-center border-b border-[#f0f3ed] px-8 py-6">
            <Link href="/" aria-label={`${storeName} home`} className="flex items-center">
              {resolvedLogoUrl ? (
                <Image
                  src={resolvedLogoUrl}
                  alt={storeName}
                  width={140}
                  height={44}
                  unoptimized
                  className="h-11 w-auto object-contain"
                  priority
                />
              ) : (
                <span className="text-xl font-bold tracking-tight text-[#173f35]">
                  {storeName}
                </span>
              )}
            </Link>
          </div>

          {/* Card body */}
          <div className="px-8 py-8">
            <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#657d45]">
              {eyebrow}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#172117]">{title}</h1>
            <p className="mt-1.5 text-sm leading-6 text-[#647064]">{description}</p>

            <div className="mt-6">{children}</div>

            {footer && (
              <div className="mt-6 border-t border-[#edf0ea] pt-5 text-center text-sm text-[#647064]">
                {footer}
              </div>
            )}
          </div>

          {/* Footer link */}
          <div className="border-t border-[#f0f3ed] px-8 py-4 text-center">
            <Link
              href="/shop"
              className="text-xs font-semibold text-[#9aaa9a] transition hover:text-[#173f35]"
            >
              ← Return to shop
            </Link>
          </div>

        </div>
      </div>
    </main>
  );
}
