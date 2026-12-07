"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, MapPin, Paintbrush, Settings2, ShieldCheck, Truck } from "lucide-react";
import type { ReactNode } from "react";

const sections = [
  { label: "General", href: "/admin/settings", icon: Settings2 },
  { label: "Branding", href: "/admin/settings/branding", icon: Paintbrush },
  { label: "Store location", href: "/admin/settings/location", icon: MapPin },
  { label: "Shipping", href: "/admin/settings/shipping", icon: Truck },
  { label: "Security", href: "/admin/settings/security", icon: ShieldCheck },
  { label: "Email & SMTP", href: "/admin/settings/email", icon: Mail },
];

export function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8 lg:px-8">
      <div>
        <p className="text-sm font-bold text-[#718071]">Store administration</p>
        <h1 className="mt-1 text-3xl font-bold">Settings</h1>
        <p className="mt-2 text-sm text-[#718071]">
          Manage your store identity, contact details, location, and account security.
        </p>
      </div>
      <div className="mt-7 grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="flex gap-2 overflow-x-auto lg:block lg:space-y-1">
          {sections.map((section) => {
            const active = pathname === section.href;
            const Icon = section.icon;
            return (
              <Link
                key={section.href}
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                  active
                    ? "bg-[#173f35] text-white"
                    : "border border-[#dfe4dc] bg-white text-[#536154] hover:border-[#173f35]"
                }`}
              >
                <Icon size={17} />
                {section.label}
              </Link>
            );
          })}
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
