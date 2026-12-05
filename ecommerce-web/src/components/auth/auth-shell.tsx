import Link from "next/link";
import type { ReactNode } from "react";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthShellProps) {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#f7f8f4] px-5 py-10 text-[#172117] sm:py-14">
      <div className="w-full max-w-md rounded-[28px] border border-[#dfe4dc] bg-white p-7 shadow-[0_20px_60px_rgba(23,63,53,.06)] sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#172117]">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#647064]">{description}</p>
        <div className="mt-7">{children}</div>
        {footer && (
          <div className="mt-6 border-t border-[#edf0ea] pt-5 text-center text-sm text-[#647064]">
            {footer}
          </div>
        )}
        <div className="mt-4 text-center">
          <Link href="/shop" className="text-xs font-semibold text-[#718071] transition hover:text-[#173f35]">
            Return to shop
          </Link>
        </div>
      </div>
    </main>
  );
}
