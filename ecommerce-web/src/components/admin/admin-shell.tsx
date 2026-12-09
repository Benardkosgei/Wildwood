"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  BadgePercent,
  ChevronLeft,
  ClipboardList,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Tag,
  Tags,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { API_URL, API_V1 } from "@/lib/api";

const navigation = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Categories", href: "/admin/categories", icon: Tags },
  { label: "Brands", href: "/admin/brands", icon: Tag },
  { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
  { label: "Support", href: "/admin/support", icon: LifeBuoy },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes },
  { label: "Coupons", href: "/admin/coupons", icon: BadgePercent },
  { label: "Quote Requests", href: "/admin/quote-requests", icon: ClipboardList },
  { label: "Payments", href: "/admin/payments", icon: ReceiptText },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [token, setToken] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [storeBrand, setStoreBrand] = useState<{ storeName: string; logoUrl: string | null }>({
    storeName: "Wildwood",
    logoUrl: null,
  });

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const savedToken = window.sessionStorage.getItem("wildwood_admin_token");
      if (!savedToken) {
        setToken(null);
        setMounted(true);
        return;
      }

      try {
        const response = await fetch(`${API_V1}/store-settings/admin/settings`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        });
        if (response.status === 401 || response.status === 403) {
          window.sessionStorage.removeItem("wildwood_admin_token");
          if (active) {
            setToken(null);
            setNotice(response.status === 401
              ? "Your admin session expired. Please sign in again."
              : "This account does not have administrator access.");
          }
        } else {
          if (!response.ok) {
            console.error("Could not verify the saved admin session.", response.status);
          }
          if (active) setToken(savedToken);
        }
      } catch (error) {
        console.error("Could not verify the saved admin session.", error);
        if (active) setToken(savedToken);
      } finally {
        if (active) setMounted(true);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  // Listen for session-expired events fired by adminFetch anywhere in the admin.
  useEffect(() => {
    function onSessionExpired(event: Event) {
      const status = (event as CustomEvent<{ status: number }>).detail?.status;
      setToken(null);
      setNotice(status === 403
        ? "This account does not have administrator access."
        : "Your admin session expired. Please sign in again.");
    }
    window.addEventListener("wildwood-admin-session-expired", onSessionExpired);
    return () => window.removeEventListener("wildwood-admin-session-expired", onSessionExpired);
  }, []);

  useEffect(() => {
    let active = true;
    const loadBrand = () => {
      fetch(`${API_V1}/store-settings/public`)
        .then(async (response) => {
          if (!response.ok) throw new Error("Could not load store branding.");
          return response.json() as Promise<{ storeName: string; logoUrl: string | null }>;
        })
        .then((data) => {
          if (active) setStoreBrand({ storeName: data.storeName || "Wildwood", logoUrl: data.logoUrl });
        })
        .catch((error: unknown) => {
          if (active) console.error("Could not load store branding.", error);
        });
    };
    loadBrand();
    window.addEventListener("wildwood-store-settings-updated", loadBrand);
    return () => {
      active = false;
      window.removeEventListener("wildwood-store-settings-updated", loadBrand);
    };
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json() as { accessToken?: string; message?: string };
      if (!response.ok || !data.accessToken) {
        throw new Error(data.message ?? "Sign-in failed.");
      }
      window.sessionStorage.setItem("wildwood_admin_token", data.accessToken);
      setToken(data.accessToken);
      setPassword("");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    window.sessionStorage.removeItem("wildwood_admin_token");
    setToken(null);
  }

  if (!mounted) {
    return <div className="min-h-screen bg-[#f4f6f2]" />;
  }

  if (!token) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#eef2ec] px-5 text-[#172117]">
        <div className="w-full max-w-md rounded-[28px] border border-[#dfe4dc] bg-white p-7 shadow-[0_20px_60px_rgba(23,63,53,.10)]">
          <Link href="/" aria-label={`${storeBrand.storeName} home`}>
            {storeBrand.logoUrl ? (
              <Image
                src={storeBrand.logoUrl.startsWith("http") ? storeBrand.logoUrl : `${API_URL}${storeBrand.logoUrl}`}
                alt={storeBrand.storeName}
                width={160}
                height={48}
                unoptimized
                className="h-12 w-auto object-contain"
                priority
              />
            ) : (
              <span className="text-sm font-bold uppercase tracking-[.16em] text-[#718071]">
                {storeBrand.storeName}
              </span>
            )}
          </Link>
          <h1 className="mt-5 text-3xl font-bold">Admin sign in</h1>
          <p className="mt-2 text-sm leading-6 text-[#718071]">
            Sign in to manage catalogue and store.
          </p>
          <form onSubmit={login} className="mt-7 space-y-4">
            <label className="block text-sm font-semibold">
              Email
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
              />
            </label>
            <label className="block text-sm font-semibold">
              Password
              <PasswordInput
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-[#dfe4dc] py-3 pl-4 pr-11 outline-none focus:border-[#173f35]"
              />
            </label>
            {notice && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#173f35] px-5 py-3.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const sidebar = (
    <aside className="flex h-full flex-col border-r border-[#dfe4dc] bg-[#173f35] text-white">
      <div className={`flex h-[72px] pt-3 ${collapsed ? "px-3" : "px-5"}`}>
        <Link
          href="/admin"
          aria-label={`${storeBrand.storeName} admin home`}
          className={`flex min-w-0 ${collapsed ? "mx-auto" : "flex-1"}`}
        >
          {storeBrand.logoUrl ? (
            <span
              aria-hidden="true"
              className={`block shrink-0 bg-contain bg-no-repeat ${
                collapsed ? "h-10 w-[60px]" : "h-12 w-full max-w-[220px]"
              }`}
              style={{
                backgroundImage: `url("${storeBrand.logoUrl.startsWith("http") ? storeBrand.logoUrl : `${API_URL}${storeBrand.logoUrl}`}")`,
              }}
            />
          ) : (
            <span className="text-xl font-bold">
              {collapsed ? storeBrand.storeName.slice(0, 1).toUpperCase() : storeBrand.storeName}
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation"
        >
          <X size={19} />
        </button>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-3">
        {navigation.map((item) => {
          const active = item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
                active
                  ? "bg-white text-[#173f35]"
                  : "text-[#d8e3de] hover:bg-white/10 hover:text-white"
              } ${collapsed ? "justify-center" : ""}`}
            >
              <Icon size={18} strokeWidth={2} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="hidden w-full items-center justify-center rounded-xl py-2.5 text-white/70 hover:bg-white/10 lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft size={18} className={collapsed ? "rotate-180" : ""} />
        </button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f2] text-[#172117]">
      <div className={`fixed inset-y-0 left-0 z-40 transition-all ${collapsed ? "w-[76px]" : "w-[260px]"} hidden lg:block`}>
        {sidebar}
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[#172117]/40"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation overlay"
          />
          <div className="relative h-full w-[260px]">{sidebar}</div>
        </div>
      )}
      <div className={`min-h-screen transition-all ${collapsed ? "lg:pl-[76px]" : "lg:pl-[260px]"}`}>
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-[#dfe4dc] bg-white/95 px-5 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#dfe4dc] p-2 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.12em] text-[#718071]">{storeBrand.storeName} store</p>
              <p className="text-sm font-bold">Administration</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              target="_blank"
              className="hidden rounded-xl border border-[#dfe4dc] px-4 py-2 text-sm font-semibold hover:border-[#173f35] sm:block"
            >
              View store
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-xl bg-[#edf1e9] px-4 py-2 text-sm font-bold text-[#173f35]"
            >
              Sign out
            </button>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
