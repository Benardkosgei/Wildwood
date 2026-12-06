import type { ReactNode } from "react";
import { CustomerSidebar } from "@/components/account/customer-sidebar";

export default function CustomerAccountLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-[65vh] bg-[#f7f8f4] px-5 py-8 text-[#172117]">
      <div className="mx-auto grid max-w-[1320px] items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <CustomerSidebar />
        <div className="min-w-0">{children}</div>
      </div>
    </main>
  );
}
