"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgePercent,
  CreditCard,
  Headset,
  Heart,
  LogOut,
  MapPin,
  Package,
  UserRound,
} from "lucide-react";
import { logoutAction } from "@/app/actions/customer-auth";

const accountLinks = [
  { label: "My orders", href: "/account/orders", icon: Package },
  { label: "My addresses", href: "/account/addresses", icon: MapPin },
  { label: "Saved items", href: "/account/saved-items", icon: Heart },
  { label: "Customer support", href: "/account/support", icon: Headset },
  { label: "Payments", href: "/account/payments", icon: CreditCard },
  { label: "Coupons", href: "/account/coupons", icon: BadgePercent },
];

export function CustomerSidebar() {
  const pathname = usePathname();

  return (
    <aside className="h-fit overflow-hidden rounded-[24px] bg-[#173f35] text-white shadow-[0_16px_40px_rgba(23,63,53,.12)] lg:sticky lg:top-24">
      <div className="border-b border-white/10 px-5 py-5">
        <Link href="/account" className="flex items-center gap-3" aria-label="Wildwood customer account">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white">
            <UserRound size={19} aria-hidden="true" />
          </span>
          <span>
          <span className="block text-sm font-bold">My account</span>
            <span className="mt-0.5 block text-xs text-[#c7d5ce]">Wildwood customer portal</span>
          </span>
        </Link>
      </div>
      <nav aria-label="Customer account" className="flex gap-1 overflow-x-auto p-3 lg:flex-col">
        {accountLinks.map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${pathname === href ? "bg-white text-[#173f35]" : "text-[#d8e3de] hover:bg-white/10 hover:text-white"}`}
          >
            <Icon size={18} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#d8e3de] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <LogOut size={18} strokeWidth={2} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
