import type { Metadata } from "next";
import { StorefrontChrome } from "@/components/storefront-chrome";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wildwood | Outdoor Living",
  description: "Explore safari tents, shade structures and outdoor furniture from Wildwood.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <StorefrontChrome>{children}</StorefrontChrome>
      </body>
    </html>
  );
}
