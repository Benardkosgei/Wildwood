import type { ReactNode } from "react";
import { SettingsLayout } from "@/components/admin/settings-layout";

export default function AdminSettingsLayout({ children }: { children: ReactNode }) {
  return <SettingsLayout>{children}</SettingsLayout>;
}
