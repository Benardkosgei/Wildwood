"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Heart, MapPin, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp, FaYoutube } from "react-icons/fa6";
import { StoreBrandLink } from "@/components/store-brand-link";
import { MobileNav } from "@/components/mobile-nav";
import { API_V1, mediaUrl } from "@/lib/api";

type StoreSettings = {
  storeName: string;
  storeTagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  town: string;
  county: string;
  country: string;
  contactEmail: string | null;
  contactPhone: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
  instagramUrl: string | null;
  whatsappUrl: string | null;
  youtubeUrl: string | null;
};

const defaultSettings: StoreSettings = {
  storeName: "Wildwood",
  storeTagline: "",
  logoUrl: null,
  faviconUrl: null,
  town: "",
  county: "",
  country: "Kenya",
  contactEmail: null,
  contactPhone: null,
  facebookUrl: null,
  tiktokUrl: null,
  instagramUrl: null,
  whatsappUrl: null,
  youtubeUrl: null,
};

const desktopLinks = [
  { href: "/shop", label: "Shop" },
  { href: "/#categories", label: "Categories" },
  { href: "/#collection", label: "Our collection" },
];

type SessionUser = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  savedItemCount: number;
};

export function StorefrontChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;
  const [settings, setSettings] = useState(defaultSettings);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [cartItemCount, setCartItemCount] = useState(0);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const mobileMenuOpen = menuOpenPath !== null && menuOpenPath === pathname;

  useEffect(() => {
    function updateFavicon(event: Event) {
      const faviconUrl = (event as CustomEvent<{ faviconUrl?: string | null }>).detail?.faviconUrl;
      if (faviconUrl === undefined) return;
      const href = faviconUrl ? mediaUrl(faviconUrl) : "/favicon.ico";
      document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((link) => {
        link.href = href;
      });
      // Also update the settings state so MobileNav re-renders with the new favicon
      setSettings((prev) => ({ ...prev, faviconUrl: faviconUrl ?? null }));
    }
    window.addEventListener("wildwood-store-settings-updated", updateFavicon);
    return () => window.removeEventListener("wildwood-store-settings-updated", updateFavicon);
  }, []);

  useEffect(() => {
    if (isAdmin) return;

    const controller = new AbortController();
    async function loadSettings() {
      try {
        const response = await fetch(`${API_V1}/store-settings/public`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Could not load public store settings.");
        const data = await response.json() as Partial<StoreSettings>;
        setSettings({
          ...defaultSettings,
          ...data,
          storeName: data.storeName || defaultSettings.storeName,
          logoUrl: data.logoUrl ?? null,
          faviconUrl: data.faviconUrl ?? null,
        });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        console.error("Could not load public store settings.", error);
      }
    }

    void loadSettings();
    window.addEventListener("wildwood-store-settings-updated", loadSettings);
    return () => {
      controller.abort();
      window.removeEventListener("wildwood-store-settings-updated", loadSettings);
    };
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) return;

    const controller = new AbortController();
    const loadSession = () => fetch("/api/auth/session", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return { authenticated: false, user: null };
        return (await response.json()) as { authenticated: boolean; user: SessionUser | null };
      })
      .then((data) => {
        setSessionUser(data.authenticated ? data.user : null);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
      });
    const reloadSession = () => { void loadSession(); };
    void loadSession();
    window.addEventListener("wildwood-saved-items-updated", reloadSession);

    return () => {
      controller.abort();
      window.removeEventListener("wildwood-saved-items-updated", reloadSession);
    };
  }, [isAdmin, pathname]);

  useEffect(() => {
    if (isAdmin) return;
    const controller = new AbortController();
    const loadCartCount = async () => {
      const guestKey = window.localStorage.getItem("wildwood_guest_cart");
      if (!guestKey) { setCartItemCount(0); return; }
      try {
        const response = await fetch(`${API_V1}/cart?guestKey=${encodeURIComponent(guestKey)}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const cart = await response.json() as { items?: { quantity: number }[] } | null;
        setCartItemCount((cart?.items ?? []).reduce((total, item) => total + item.quantity, 0));
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    };
    const refreshCartCount = () => { void loadCartCount(); };
    void loadCartCount();
    window.addEventListener("wildwood-cart-updated", refreshCartCount);
    window.addEventListener("storage", refreshCartCount);
    return () => {
      controller.abort();
      window.removeEventListener("wildwood-cart-updated", refreshCartCount);
      window.removeEventListener("storage", refreshCartCount);
    };
  }, [isAdmin]);

  if (isAdmin) return children;

  const accountHref = sessionUser ? "/account" : "/login";
  const accountLabel = sessionUser
    ? sessionUser.firstName || "Account"
    : "Sign in";

  const address = [settings.town, settings.county, settings.country].filter(Boolean).join(", ");
  const socialLinks = [
    { label: "Facebook", url: settings.facebookUrl, Icon: FaFacebookF },
    { label: "TikTok", url: settings.tiktokUrl, Icon: FaTiktok },
    { label: "Instagram", url: settings.instagramUrl, Icon: FaInstagram },
    { label: "WhatsApp", url: settings.whatsappUrl, Icon: FaWhatsapp },
    { label: "YouTube", url: settings.youtubeUrl, Icon: FaYoutube },
  ].flatMap((social) => {
    if (!social.url) return [];
    try {
      const url = new URL(social.url);
      return url.protocol === "https:" ? [{ ...social, url: url.href }] : [];
    } catch {
      return [];
    }
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8f4] text-[#172117]">
      <div className="bg-[#173f35] px-4 py-1 text-white sm:px-6">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 items-center gap-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3">
          <nav
            aria-label="Social media"
            className="flex items-center justify-center gap-1 sm:justify-self-start"
          >
            {socialLinks.map(({ label, url, Icon }) => (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit us on ${label}`}
                title={label}
                className="grid h-7 w-7 place-items-center rounded-full text-white/85 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Icon size={16} aria-hidden="true" />
              </a>
            ))}
          </nav>
          <p className="text-center text-xs font-medium sm:col-start-2 sm:row-start-1">
            {settings.storeTagline || "Thoughtful pieces for life outside"}
          </p>
          <span aria-hidden="true" className="hidden sm:col-start-3 sm:row-start-1 sm:block" />
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-[#e5e9e2] bg-white/95 shadow-[0_4px_18px_rgba(23,63,53,0.04)] backdrop-blur">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-[76px] items-center gap-3 lg:gap-6">
            <StoreBrandLink
              storeName={settings.storeName}
              logoUrl={settings.logoUrl}
              showStoreName={false}
              className="min-w-0 shrink-0 text-lg sm:text-xl"
            />

            <nav aria-label="Main navigation" className="hidden items-center gap-6 text-sm font-semibold text-[#526258] lg:flex">
              {desktopLinks.map((item) => (
                <Link key={item.href} href={item.href} className="transition-colors hover:text-[#173f35]">
                  {item.label}
                </Link>
              ))}
            </nav>

            <form action="/shop" className="hidden min-w-[180px] max-w-md flex-1 lg:block">
              <label htmlFor="storefront-search" className="sr-only">Search products</label>
              <div className="flex items-center rounded-full border border-[#dfe5dc] bg-[#f8faf7] px-4 transition focus-within:border-[#789083]">
                <Search size={17} aria-hidden="true" className="shrink-0 text-[#718071]" />
                <input
                  id="storefront-search"
                  name="q"
                  placeholder="Search products"
                  className="w-full bg-transparent px-3 py-3 text-sm outline-none placeholder:text-[#89948b]"
                />
              </div>
            </form>

            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <Link
                href={accountHref}
                aria-label={accountLabel}
                className="hidden items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-[#526258] transition hover:bg-[#f1f5f0] hover:text-[#173f35] md:inline-flex"
              >
                <UserRound size={19} aria-hidden="true" />
                <span className="hidden xl:inline">{accountLabel}</span>
              </Link>
              <Link
                href="/wishlist"
                aria-label={`Saved items, ${sessionUser?.savedItemCount ?? 0} items`}
                className="relative hidden md:inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#f1f5f0] text-[#29483e] transition hover:bg-[#e8eee6] hover:text-[#173f35]"
              >
                <Heart size={21} aria-hidden="true" />{Boolean(sessionUser?.savedItemCount) && <span className="absolute right-0 top-0 grid min-h-5 min-w-5 -translate-y-1/4 translate-x-1/4 place-items-center rounded-full border border-[#12372f] bg-white px-1 text-[10px] font-extrabold leading-none text-[#12372f]">{sessionUser?.savedItemCount}</span>}
              </Link>
              <Link
                href="/cart"
                aria-label={`Shopping cart, ${cartItemCount} items`}
                className="relative hidden md:inline-flex items-center gap-2 rounded-full bg-[#173f35] px-3 py-2.5 text-sm font-bold text-white transition hover:bg-[#245b4e] sm:px-4"
              >
                <ShoppingBag size={18} aria-hidden="true" />
                <span className="hidden sm:inline">Cart</span>
                {Boolean(cartItemCount) && <span className="absolute right-0 top-0 grid min-h-5 min-w-5 -translate-y-1/4 translate-x-1/4 place-items-center rounded-full border border-[#12372f] bg-white px-1 text-[10px] font-extrabold leading-none text-[#12372f]">{cartItemCount}</span>}
              </Link>
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-storefront-menu"
                onClick={() => setMenuOpenPath(mobileMenuOpen ? null : pathname ?? "/")}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#173f35] transition hover:bg-[#f1f5f0] lg:hidden"
              >
                {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            </div>
          </div>

          <form action="/shop" className="pb-3 lg:hidden">
            <label htmlFor="mobile-storefront-search" className="sr-only">Search products</label>
            <div className="flex items-center rounded-full border border-[#dfe5dc] bg-[#f8faf7] px-4 transition focus-within:border-[#789083]">
              <Search size={17} aria-hidden="true" className="shrink-0 text-[#718071]" />
              <input
                id="mobile-storefront-search"
                name="q"
                placeholder="Search products"
                className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-[#89948b]"
              />
            </div>
          </form>

          {mobileMenuOpen && (
            <nav
              id="mobile-storefront-menu"
              aria-label="Mobile navigation"
              className="grid gap-1 border-t border-[#edf0ea] py-3 text-sm font-semibold lg:hidden"
            >
              {[
                ...desktopLinks,
                ...(sessionUser
                  ? [{ href: "/account", label: "My account" }]
                  : [
                      { href: "/login", label: "Sign in" },
                      { href: "/register", label: "Create account" },
                    ]),
                { href: "/wishlist", label: `Saved items${sessionUser?.savedItemCount ? ` (${sessionUser.savedItemCount})` : ""}` },
                { href: "/cart", label: `Shopping cart${cartItemCount ? ` (${cartItemCount})` : ""}` },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpenPath(null)}
                  className="rounded-xl px-3 py-3 text-[#526258] transition hover:bg-[#f1f5f0] hover:text-[#173f35]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col pb-20 md:pb-0">{children}</div>

      <footer className="mt-auto bg-[#12372f] text-white">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_.7fr_1fr] lg:gap-16 lg:px-8 lg:py-14">
          <div>
            <StoreBrandLink
              storeName={settings.storeName}
              logoUrl={settings.logoUrl}
              className="text-xl text-white"
            />
            <p className="mt-4 max-w-sm text-sm leading-6 text-[#c7d5ce]">
              { "Find the pieces that make time outside feel like time well spent."}
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <h2 className="text-sm font-bold uppercase tracking-[.14em] text-[#dce8df]">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm text-[#c7d5ce]">
              <li><Link href="/" className="transition hover:text-white">Home</Link></li>
              <li><Link href="/shop" className="transition hover:text-white">Shop all</Link></li>
              <li><Link href="/#categories" className="transition hover:text-white">Shop by category</Link></li>
              <li><Link href="/wishlist" className="transition hover:text-white">Wishlist</Link></li>
            </ul>
          </nav>

          <div id="support">
            <h2 className="text-sm font-bold uppercase tracking-[.14em] text-[#dce8df]">Store & support</h2>
            <div className="mt-4 space-y-3 text-sm text-[#c7d5ce]">
              {address && (
                <p className="flex items-start gap-2.5">
                  <MapPin size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{address}</span>
                </p>
              )}
              {settings.contactEmail && (
                <a href={`mailto:${settings.contactEmail}`} className="block transition hover:text-white">
                  {settings.contactEmail}
                </a>
              )}
              {settings.contactPhone && (
                <a href={`tel:${settings.contactPhone}`} className="block transition hover:text-white">
                  {settings.contactPhone}
                </a>
              )}
              {!address && !settings.contactEmail && !settings.contactPhone && (
                <p>For product details and availability, visit the shop or contact us from a product page.</p>
              )}
              <Link href="/shop" className="inline-flex items-center gap-2 pt-1 font-semibold text-white transition hover:text-[#dce8df]">
                Browse the collection <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-4 text-xs text-[#b8c9bf] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>© {settings.storeName}. All rights reserved.</p>
            <p>Outdoor living, thoughtfully chosen.</p>
          </div>
        </div>
      </footer>

      {/* ── Mobile bottom navigation bar ── */}
      <MobileNav
        cartItemCount={cartItemCount}
        savedItemCount={sessionUser?.savedItemCount ?? 0}
        isLoggedIn={Boolean(sessionUser)}
        faviconUrl={settings.faviconUrl}
        storeName={settings.storeName}
      />
    </div>
  );
}
