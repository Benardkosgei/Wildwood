"use client";

import { EllipsisVertical } from "lucide-react";
import type { ReactNode } from "react";

export type RowAction = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  destructive?: boolean;
};

export function RowActions({ actions, label = "Row actions" }: { actions: RowAction[]; label?: string }) {
  return (
    <div className="relative flex justify-end">
      <details className="group">
        <summary
          className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-lg border border-[#dfe4dc] text-[#536154] hover:border-[#173f35] hover:bg-[#edf1e9]"
          aria-label={label}
        >
          <EllipsisVertical size={18} />
        </summary>
        <div className="absolute right-0 top-11 z-50 min-w-36 overflow-hidden rounded-xl border border-[#dfe4dc] bg-white py-1 shadow-[0_12px_35px_rgba(23,33,23,.16)]">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={(event) => {
                const details = event.currentTarget.closest("details");
                if (details) details.removeAttribute("open");
                action.onClick();
              }}
              className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold ${
                action.destructive
                  ? "text-[#9a4b43] hover:bg-[#fdebea]"
                  : "text-[#536154] hover:bg-[#edf1e9]"
              }`}
            >
              {action.icon}
              {action.label}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
