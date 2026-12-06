"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AuthActionState } from "@/app/actions/customer-auth";
import { getActionAccessToken } from "@/lib/auth-dal";
import { API_V1 } from "@/lib/api";
import { clearCustomerSession } from "@/lib/auth-session";

type AccountApiError = { message?: string | string[] };

async function apiMessage(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as AccountApiError;
    if (Array.isArray(body.message)) return body.message.join(", ");
    if (body.message) return body.message;
  } catch {
    // Keep the fallback for non-JSON errors.
  }
  return fallback;
}

async function accessTokenFor(path: string) {
  const accessToken = await getActionAccessToken();
  if (!accessToken) redirect(`/login?next=${encodeURIComponent(path)}`);
  return accessToken;
}

async function submitAccountRequest(path: string, method: string, body?: unknown) {
  const accessToken = await accessTokenFor(path.startsWith("/auth/") ? `/account/${path.slice(6)}` : "/account");
  const response = await fetch(`${API_V1}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  if (response.status === 401) {
    await clearCustomerSession();
    redirect("/login?next=/account");
  }
  return response;
}

export async function saveCustomerAddressAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const id = String(formData.get("id") ?? "").trim();
  const payload = {
    type: String(formData.get("type") ?? "SHIPPING"),
    recipient: String(formData.get("recipient") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    line1: String(formData.get("line1") ?? "").trim(),
    line2: String(formData.get("line2") ?? "").trim(),
    county: String(formData.get("county") ?? "").trim(),
    town: String(formData.get("town") ?? "").trim(),
    estate: String(formData.get("estate") ?? "").trim(),
    postalCode: String(formData.get("postalCode") ?? "").trim(),
    isDefault: formData.get("isDefault") === "on",
  };
  const fieldErrors: Record<string, string> = {};
  if (payload.recipient.length < 2) fieldErrors.recipient = "Enter the recipient name.";
  if (payload.phone.length < 7) fieldErrors.phone = "Enter a valid phone number.";
  if (payload.line1.length < 2) fieldErrors.line1 = "Enter a street or building address.";
  if (payload.county.length < 2) fieldErrors.county = "Enter a county.";
  if (payload.town.length < 2) fieldErrors.town = "Enter a town or city.";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };

  const response = await submitAccountRequest(`/auth/addresses${id ? `/${encodeURIComponent(id)}` : ""}`, id ? "PATCH" : "POST", payload);
  if (!response.ok) return { status: "error", message: await apiMessage(response, "Could not save this address.") };
  revalidatePath("/account/addresses");
  return { status: "success", message: id ? "Address updated." : "Address saved." };
}

export async function removeCustomerAddressAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { status: "error", message: "Address could not be identified." };
  const response = await submitAccountRequest(`/auth/addresses/${encodeURIComponent(id)}`, "DELETE");
  if (!response.ok) return { status: "error", message: await apiMessage(response, "Could not remove this address.") };
  revalidatePath("/account/addresses");
  return { status: "success", message: "Address removed." };
}

export async function removeSavedItemAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { status: "error", message: "Saved item could not be identified." };
  const response = await submitAccountRequest(`/auth/saved-items/${encodeURIComponent(id)}`, "DELETE");
  if (!response.ok) return { status: "error", message: await apiMessage(response, "Could not remove this item.") };
  revalidatePath("/account/saved-items");
  revalidatePath("/wishlist");
  return { status: "success", message: "Item removed from saved items." };
}

export async function addSavedItemAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const productId = String(formData.get("productId") ?? "").trim();
  if (!productId) return { status: "error", message: "Product could not be identified." };
  const response = await submitAccountRequest("/auth/saved-items", "POST", { productId });
  if (!response.ok) return { status: "error", message: await apiMessage(response, "Could not save this item.") };
  revalidatePath("/account/saved-items");
  return { status: "success", message: "Saved to your account." };
}

export async function sendCustomerSupportAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const subject = String(formData.get("subject") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const fieldErrors: Record<string, string> = {};
  if (subject.length < 3) fieldErrors.subject = "Add a short subject.";
  if (message.length < 10) fieldErrors.message = "Please include at least 10 characters.";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };
  const response = await submitAccountRequest("/auth/support", "POST", { subject, message });
  if (!response.ok) return { status: "error", message: await apiMessage(response, "Could not send your message.") };
  const body = (await response.json()) as { message?: string };
  revalidatePath("/account/support");
  return { status: "success", message: body.message ?? "Your message has been sent to customer support." };
}
