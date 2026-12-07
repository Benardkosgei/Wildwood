/**
 * Centralised SweetAlert2 helpers.
 * Import from here instead of configuring Swal directly in each component.
 */
import Swal, { type SweetAlertOptions } from "sweetalert2";

/** Shared visual theme — matches Wildwood brand colours. */
const BASE: SweetAlertOptions = {
  confirmButtonColor: "#173f35",
  cancelButtonColor: "#6b7280",
  customClass: {
    popup:         "rounded-2xl font-sans text-[#172117]",
    confirmButton: "rounded-full px-6 py-2.5 text-sm font-bold",
    cancelButton:  "rounded-full px-6 py-2.5 text-sm font-bold",
    denyButton:    "rounded-full px-6 py-2.5 text-sm font-bold",
  },
};

/** Transient top-right toast — for non-blocking feedback. */
export function toast(icon: "success" | "error" | "info" | "warning", title: string, text?: string) {
  return Swal.fire({
    ...BASE,
    icon,
    title,
    text,
    toast: true,
    position: "top-end",
    timer: icon === "success" ? 1800 : icon === "error" ? 3000 : 2200,
    timerProgressBar: true,
    showConfirmButton: false,
  });
}

/** Full-screen success modal. */
export function success(title: string, text?: string) {
  return Swal.fire({ ...BASE, icon: "success", title, text });
}

/** Full-screen error modal. */
export function error(title: string, text?: string) {
  return Swal.fire({ ...BASE, icon: "error", title, text });
}

/** Full-screen warning / confirmation. Returns true when user clicked Confirm. */
export async function confirm(
  title: string,
  html: string,
  opts?: { confirmText?: string; cancelText?: string; icon?: "warning" | "question" },
): Promise<boolean> {
  const result = await Swal.fire({
    ...BASE,
    icon: opts?.icon ?? "warning",
    title,
    html,
    showCancelButton: true,
    confirmButtonText: opts?.confirmText ?? "Yes, continue",
    cancelButtonText:  opts?.cancelText  ?? "Cancel",
    reverseButtons: true,
  });
  return result.isConfirmed;
}
