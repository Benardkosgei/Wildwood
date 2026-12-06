import type { Metadata } from "next";
import { StorefrontChrome } from "@/components/storefront-chrome";
import "./globals.css";

const fallbackMetadata: Metadata = {
  title: "Wildwood | Outdoor Living",
  description: "Explore safari tents, shade structures and outdoor furniture from Wildwood.",
  icons: { icon: "/favicon.ico" },
};

export async function generateMetadata(): Promise<Metadata> {
  try {
    const apiUrl = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
    const response = await fetch(`${apiUrl.replace(/\/$/, "")}/api/v1/store-settings/public`, { cache: "no-store" });
    if (!response.ok) return fallbackMetadata;
    const settings = await response.json() as { faviconUrl?: string | null };
    if (!settings.faviconUrl) return fallbackMetadata;
    const faviconUrl = /^(https?:|data:)/i.test(settings.faviconUrl)
      ? settings.faviconUrl
      : `${apiUrl.replace(/\/$/, "")}${settings.faviconUrl}`;
    return { ...fallbackMetadata, icons: { icon: [{ url: faviconUrl }] } };
  } catch {
    return fallbackMetadata;
  }
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <StorefrontChrome>{children}</StorefrontChrome>
      </body>
    </html>
  );
}
