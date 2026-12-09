"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Heart, Home, ShoppingBag, Store, UserRound } from "lucide-react";
import { mediaUrl } from "@/lib/api";

type Props = {
  cartItemCount: number;
  savedItemCount: number;
  isLoggedIn: boolean;
  faviconUrl: string | null;
  storeName: string;
};

/*
 * HOW THE NOTCH WORKS
 * ───────────────────
 * We render the bar as THREE pieces:
 *
 *   [left dark strip] [notch SVG — fixed 160px wide] [right dark strip]
 *
 * The notch SVG has a fixed pixel size so the arc is NEVER distorted.
 * The two side strips are plain dark-green divs that stretch to fill
 * the remaining width with flex-1.
 *
 * The SVG viewBox is 160 × 80.  The arc is a true semicircle of radius 40
 * centred at (80, 0).  It dips to y=40 at the bottom.
 *
 * The FAB (60px circle + 5px white ring via box-shadow) floats above the
 * notch centre, vertically centred in the arc.
 */
function NotchSvg({ color }: { color: string }) {
  const W = 140;   // fixed pixel width — NEVER stretched
  const H = 58;    // bar height
  const cx = W / 2;  // 70
  const r  = 36;   // notch radius — slightly bigger than FAB+ring (26+4=30)

  /*
   * Smooth concave arc path:
   *   Start at top-left (0,0)
   *   Line to (cx-r, 0) = (36, 0)
   *   Cubic bezier shoulder DOWN
   *   Cubic bezier shoulder UP
   *   Line to (W, 0) = (160, 0)
   *   Rectangle closes bottom
   *
   * Control points are chosen so the tangent at the entry/exit
   * is perfectly horizontal (smooth join with the flat side strips).
   */
  const d = [
    `M0,0`,
    `L${cx - r},0`,
    `C${cx - r},0 ${cx - r + 4},${r} ${cx},${r}`,
    `C${cx + r - 4},${r} ${cx + r},0 ${cx + r},0`,
    `L${W},0`,
    `L${W},${H}`,
    `L0,${H}`,
    `Z`,
  ].join(" ");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}      aria-hidden="true"
      style={{ display: "block", flexShrink: 0 }}
    >
      <path d={d} fill={color} />
    </svg>
  );
}

export function MobileNav({
  cartItemCount,
  savedItemCount,
  isLoggedIn,
  faviconUrl,
  storeName,
}: Props) {
  const pathname = usePathname() ?? "/";

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  const tabClass = (href: string) =>
    [
      "relative z-10 flex flex-1 flex-col items-center justify-end gap-0.5 pb-2 pt-1",
      "text-[10px] font-semibold transition-colors select-none",
      isActive(href) ? "text-white" : "text-white/50 hover:text-white/80",
    ].join(" ");

  const BAR_H  = 58;   // bar height px
  const FAB_D  = 52;   // FAB circle diameter px
  const RING   = 4;    // white ring thickness (via box-shadow)
  // FAB lifts so its centre is at y=0 of the bar (top edge)
  // wrapper height = BAR_H + FAB half = 58 + 26 = 84
  const WRAP_H = BAR_H + FAB_D / 2;  // 84
  const fabTop = 0;    // FAB top edge sits at wrapper top (centre = 26px from top = bar top)

  const BAR_COLOR = "#173f35";

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="relative" style={{ height: WRAP_H }}>

        {/* ── Bar: left strip + notch SVG + right strip ── */}
        <div
          className="absolute inset-x-0 bottom-0 flex items-end overflow-hidden"
          style={{ height: BAR_H }}
        >
          {/* Left strip */}
          <div className="flex-1 self-stretch" style={{ background: BAR_COLOR }} />

          {/* Notch — fixed 160px, never distorted */}
          <NotchSvg color={BAR_COLOR} />

          {/* Right strip */}
          <div className="flex-1 self-stretch" style={{ background: BAR_COLOR }} />
        </div>

        {/* ── Tab links ── */}
        <div
          className="absolute inset-x-0 bottom-0 flex items-stretch"
          style={{ height: BAR_H, zIndex: 15 }}
        >
          <Link href="/" className={tabClass("/")}>
            <Home size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>Home</span>
          </Link>

          <Link href="/shop" className={tabClass("/shop")}>
            <Store size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>Shop</span>
          </Link>

          {/* Centre gap — 140px to match notch SVG */}
          <div style={{ width: 140, flexShrink: 0 }} />

          <Link
            href="/wishlist"
            aria-label={`Saved items, ${savedItemCount} items`}
            className={tabClass("/wishlist")}
          >
            <span className="relative">
              <Heart size={20} strokeWidth={1.8} aria-hidden="true" />
              {savedItemCount > 0 && (
                <span
                  className="absolute grid place-items-center rounded-full bg-white text-[#173f35] font-extrabold"
                  style={{
                    right: -10, top: -8,
                    minWidth: 15, minHeight: 15,
                    fontSize: 8, lineHeight: 1,
                    padding: "0 2px",
                    border: "1px solid #173f35",
                  }}
                >
                  {savedItemCount > 99 ? "99+" : savedItemCount}
                </span>
              )}
            </span>
            <span>Saved</span>
          </Link>

          <Link
            href={isLoggedIn ? "/account" : "/login"}
            className={tabClass(isLoggedIn ? "/account" : "/login")}
          >
            <UserRound size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>{isLoggedIn ? "Account" : "Sign in"}</span>
          </Link>
        </div>

        {/* ── FAB ── */}
        <Link
          href="/cart"
          aria-label={`Shopping cart, ${cartItemCount} items`}
          className="absolute flex items-center justify-center rounded-full bg-[#173f35] text-white transition-transform active:scale-95 hover:bg-[#245b4d]"
          style={{
            width:  FAB_D,
            height: FAB_D,
            top:    fabTop,
            left:   "50%",
            transform: "translateX(-50%)",
            zIndex: 25,
            boxShadow: `0 0 0 ${RING}px white, 0 8px 24px rgba(23,63,53,0.5)`,
          }}
        >
          {faviconUrl ? (
            <div
              className="overflow-hidden rounded-full"
              style={{ width: FAB_D - 10, height: FAB_D - 10, position: "relative" }}
            >
              <Image
                src={mediaUrl(faviconUrl)}
                alt={storeName}
                fill
                unoptimized
                sizes={`${FAB_D}px`}
                className="object-cover"
              />
            </div>
          ) : (
            <ShoppingBag size={22} aria-hidden="true" />
          )}

          {/* Cart badge */}
          {cartItemCount > 0 && (
            <span
              className="absolute grid place-items-center rounded-full bg-[#e05c4a] text-white font-extrabold"
              style={{
                right: -4, top: -4,
                minWidth: 20, minHeight: 20,
                fontSize: 10, lineHeight: 1,
                padding: "0 3px",
                border: "2px solid white",
                zIndex: 30,
              }}
            >
              {cartItemCount > 99 ? "99+" : cartItemCount}
            </span>
          )}
        </Link>

      </div>
    </nav>
  );
}
