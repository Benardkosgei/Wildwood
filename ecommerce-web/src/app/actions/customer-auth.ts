"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_V1 } from "@/lib/api";
import { sanitizeRedirectPath } from "@/lib/auth-crypto";
import { getActionAccessToken } from "@/lib/auth-dal";
import {
  clearCustomerSession,
  readCustomerSession,
  writeCustomerSession,
} from "@/lib/auth-session";

export type AuthActionState = {
  status?: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

type ApiErrorBody = {
  message?: string | string[];
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function extractApiError(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as ApiErrorBody;
    if (Array.isArray(data.message)) return data.message.join(", ");
    if (typeof data.message === "string" && data.message.trim()) return data.message;
  } catch {
    // Ignore non-JSON bodies
  }
  return fallback;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextPath = sanitizeRedirectPath(String(formData.get("next") ?? "/account"), "/account");

  const fieldErrors: Record<string, string> = {};
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "Enter a valid email address.";
  if (!password) fieldErrors.password = "Enter your password.";

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors, values: { email } };
  }

  let tokens: { accessToken: string; refreshToken: string } | null = null;
  try {
    const response = await fetch(`${API_V1}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });

    if (!response.ok) {
      const message = await extractApiError(response, "Invalid email or password.");
      return { status: "error", message, values: { email } };
    }

    const data = (await response.json()) as {
      accessToken?: string;
      refreshToken?: string;
    };
    if (!data.accessToken || !data.refreshToken) {
      return { status: "error", message: "Unable to sign in right now.", values: { email } };
    }
    tokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
  } catch {
    return {
      status: "error",
      message: "Unable to reach the authentication service. Please try again.",
      values: { email },
    };
  }

  await writeCustomerSession(tokens);
  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const nextPath = sanitizeRedirectPath(String(formData.get("next") ?? "/account"), "/account");

  const values = { firstName, lastName, email, phone };
  const fieldErrors: Record<string, string> = {};

  if (firstName.length < 2) fieldErrors.firstName = "First name must be at least 2 characters.";
  if (lastName.length < 2) fieldErrors.lastName = "Last name must be at least 2 characters.";
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "Enter a valid email address.";
  if (password.length < 12) {
    fieldErrors.password = "Password must be at least 12 characters long.";
  }
  if (password !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors, values };
  }

  let tokens: { accessToken: string; refreshToken: string } | null = null;
  try {
    const response = await fetch(`${API_V1}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName,
        lastName,
        email,
        ...(phone ? { phone } : {}),
        password,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const message = await extractApiError(response, "Could not create your account.");
      return { status: "error", message, values };
    }

    const data = (await response.json()) as {
      accessToken?: string;
      refreshToken?: string;
    };
    if (!data.accessToken || !data.refreshToken) {
      return { status: "error", message: "Could not start your session.", values };
    }
    tokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
  } catch {
    return {
      status: "error",
      message: "Unable to reach the registration service. Please try again.",
      values,
    };
  }

  await writeCustomerSession(tokens);
  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function forgotPasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return {
      status: "error",
      fieldErrors: { email: "Enter a valid email address." },
      values: { email },
    };
  }

  try {
    const response = await fetch(`${API_V1}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      cache: "no-store",
    });
    if (!response.ok) {
      const message = await extractApiError(
        response,
        "Could not process your password reset request.",
      );
      return { status: "error", message, values: { email } };
    }

    const data = (await response.json()) as { message?: string };
    return {
      status: "success",
      message:
        data.message ??
        "If an account exists for that email address, we have sent password reset instructions.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to reach the password reset service. Please try again.",
      values: { email },
    };
  }
}

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const token = String(formData.get("token") ?? "").trim();
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const fieldErrors: Record<string, string> = {};
  if (!token) {
    return {
      status: "error",
      message: "Reset link is missing or invalid. Please request a new password reset.",
    };
  }
  if (newPassword.length < 12) {
    fieldErrors.newPassword = "New password must be at least 12 characters long.";
  }
  if (newPassword !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors };
  }

  try {
    const response = await fetch(`${API_V1}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
      cache: "no-store",
    });
    if (!response.ok) {
      const message = await extractApiError(
        response,
        "Reset link is invalid or has expired. Please request a new one.",
      );
      return { status: "error", message };
    }

    const data = (await response.json()) as { message?: string };
    await clearCustomerSession();
    return {
      status: "success",
      message: data.message ?? "Your password has been reset. You can now sign in.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to reset your password right now. Please try again.",
    };
  }
}

export async function logoutAction() {
  const session = await readCustomerSession();
  if (session?.refreshToken) {
    try {
      await fetch(`${API_V1}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
        cache: "no-store",
      });
    } catch {
      // Clear local session cookie even if backend revocation request fails.
    }
  }
  await clearCustomerSession();
  revalidatePath("/", "layout");
  redirect("/login?loggedOut=1");
}

export async function updateProfileAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const accessToken = await getActionAccessToken();
  if (!accessToken) {
    redirect("/login?next=/account");
  }

  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();

  const fieldErrors: Record<string, string> = {};
  if (firstName.length < 2) fieldErrors.firstName = "First name must be at least 2 characters.";
  if (lastName.length < 2) fieldErrors.lastName = "Last name must be at least 2 characters.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors };
  }

  let unauthorized = false;
  try {
    const response = await fetch(`${API_V1}/auth/me`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ firstName, lastName, phone }),
      cache: "no-store",
    });

    if (response.status === 401) {
      unauthorized = true;
    } else if (!response.ok) {
      const message = await extractApiError(response, "Could not update your profile.");
      return { status: "error", message };
    }
  } catch {
    return { status: "error", message: "Could not update your profile right now." };
  }

  if (unauthorized) {
    await clearCustomerSession();
    redirect("/login?next=/account");
  }

  revalidatePath("/account");
  return { status: "success", message: "Profile updated." };
}

export async function changePasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const accessToken = await getActionAccessToken();
  if (!accessToken) {
    redirect("/login?next=/account");
  }

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const fieldErrors: Record<string, string> = {};
  if (!currentPassword) fieldErrors.currentPassword = "Enter your current password.";
  if (newPassword.length < 12) {
    fieldErrors.newPassword = "New password must be at least 12 characters long.";
  }
  if (newPassword !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors };
  }

  try {
    const response = await fetch(`${API_V1}/auth/password`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
      cache: "no-store",
    });

    if (response.status === 401) {
      const message = await extractApiError(response, "Current password is incorrect.");
      return { status: "error", message };
    }

    if (!response.ok) {
      const message = await extractApiError(response, "Could not update your password.");
      return { status: "error", message };
    }

    return { status: "success", message: "Password updated successfully." };
  } catch {
    return { status: "error", message: "Could not update your password right now." };
  }
}
