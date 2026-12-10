"use client";

import Link from "next/link";
import { Leaf } from "lucide-react";
import { API_URL } from "@/lib/api";

export function StoreBrandLink({
  className = "",
  storeName = "Wildwood",
  logoUrl: logoPath = null,
  showStoreName = true,
}: {
  className?: string;
  storeName?: string;
  logoUrl?: string | null;
  showStoreName?: boolean;
}) {
  const logoUrl = logoPath
    ? logoPath.startsWith("http") ? logoPath : `${API_URL}${logoPath}`
    : null;

  return (
    <Link href="/" aria-label={`${storeName} home`} className={`inline-flex items-center border gap-3 font-bold tracking-tight ${className}`}>
      {logoUrl ? (
        <span
          role="img"
          aria-label={`${storeName} logo`}
          className="h-12 w-24 shrink-0 bg-contain bg-center bg-no-repeat sm:h-14 sm:w-36"
          style={{ backgroundImage: `url("${logoUrl}")` }}
        />
      ) : (
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e9f0e8] text-[#173f35]">
          <Leaf size={19} />
        </span>
      )}
      {/* {showStoreName && <span className="max-w-[12rem] truncate">{storeName}</span>} */}
    </Link>
  );
}
