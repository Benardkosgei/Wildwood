import { cache } from "react";
import { redirect } from "next/navigation";
import { API_V1 } from "@/lib/api";
import {
  ACCESS_REFRESH_BUFFER_MS,
  sanitizeRedirectPath,
} from "@/lib/auth-crypto";
import {
  clearCustomerSession,
  readCustomerSession,
  refreshBackendSession,
  writeCustomerSession,
} from "@/lib/auth-session";

export type CustomerProfile = {
  id: string;
  email: string;
  phone: string | null;
  status: string;
  createdAt: string;
  firstName: string | null;
  lastName: string | null;
  ordersCount: number;
};

export type CustomerOrder = {
  id: string;
  orderNumber: string;
  status: string;
  currency: string;
  payableTotal: string;
  createdAt: string;
  _count: { items: number };
};

export const getCurrentCustomer = cache(async (): Promise<CustomerProfile | null> => {
  const session = await readCustomerSession();
  if (!session) return null;

  try {
    const response = await fetch(`${API_V1}/auth/me`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as CustomerProfile;
  } catch {
    return null;
  }
});

export const requireCustomer = cache(async (nextPath = "/account"): Promise<CustomerProfile> => {
  const customer = await getCurrentCustomer();
  if (!customer) {
    redirect(`/login?next=${encodeURIComponent(sanitizeRedirectPath(nextPath))}`);
  }
  return customer;
});

export const getCustomerOrders = cache(async (): Promise<CustomerOrder[]> => {
  const session = await readCustomerSession();
  if (!session) return [];

  try {
    const response = await fetch(`${API_V1}/auth/orders`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) return [];
    return (await response.json()) as CustomerOrder[];
  } catch {
    return [];
  }
});

export async function getActionAccessToken(): Promise<string | null> {
  const session = await readCustomerSession();
  if (!session) return null;

  if (session.accessExpiresAt > Date.now() + ACCESS_REFRESH_BUFFER_MS) {
    return session.accessToken;
  }

  const refreshed = await refreshBackendSession(session.refreshToken);
  if (!refreshed) {
    await clearCustomerSession();
    return null;
  }

  const updated = await writeCustomerSession(refreshed);
  return updated.accessToken;
}
