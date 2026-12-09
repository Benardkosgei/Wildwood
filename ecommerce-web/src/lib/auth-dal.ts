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
  hasPassword: boolean;
  hasGoogleAccount: boolean;
};

export type CustomerOrder = {
  id: string;
  orderNumber: string;
  status: string;
  currency: string;
  payableTotal: string;
  createdAt: string;
  _count: { items: number };
  items?: {
    id: string;
    name: string;
    quantity: number;
    product: {
      images?: { url: string; altText: string | null }[];
    } | null;
  }[];
};

export type CustomerSupportTicket = {
  id: string; subject: string; message: string; status: string; response: string | null; createdAt: string; updatedAt: string;
};

export type CustomerAddress = {
  id: string;
  type: "SHIPPING" | "BILLING";
  recipient: string;
  phone: string;
  line1: string;
  line2: string | null;
  county: string;
  town: string;
  estate: string | null;
  postalCode: string | null;
  isDefault: boolean;
};

export type CustomerSavedItem = {
  id: string;
  product: {
    id: string;
    name: string;
    slug: string;
    regularPrice: string | null;
    salePrice: string | null;
    images: { url: string; altText: string | null }[];
    category: { name: string; slug: string } | null;
  };
};

export type CustomerPayment = {
  id: string;
  reference: string;
  channel: string | null;
  amount: string;
  currency: string;
  status: string;
  createdAt: string;
  order: { id: string; orderNumber: string };
};

export type AvailableCoupon = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minimumTotal: string | null;
  startsAt: string | null;
  expiresAt: string | null;
};

export const getCurrentCustomer = cache(async (): Promise<CustomerProfile | null> => {
  const session = await readCustomerSession();
  if (!session) return null;
  const accessToken = await getActionAccessToken();
  if (!accessToken) return null;
  const response = await fetch(`${API_V1}/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Could not load your account (${response.status}).`);
  return (await response.json()) as CustomerProfile;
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
  const accessToken = await getActionAccessToken();
  if (!accessToken) redirect("/login?next=/account/orders");
  const response = await fetch(`${API_V1}/auth/orders`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (response.status === 401) {
    await clearCustomerSession();
    redirect("/login?next=/account/orders");
  }
  if (!response.ok) throw new Error(`Could not load your orders (${response.status}).`);
  return (await response.json()) as CustomerOrder[];
});

export async function customerApiGet<T>(path: string): Promise<T> {
  const session = await readCustomerSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  const accessToken = await getActionAccessToken();
  if (!accessToken) redirect("/login?next=/account");
  const response = await fetch(`${API_V1}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (response.status === 401) {
    await clearCustomerSession();
    redirect("/login?next=/account");
  }
  if (!response.ok) throw new Error(`Could not load customer account data (${response.status}).`);
  return (await response.json()) as T;
}

export const getCustomerAddresses = cache(() => customerApiGet<CustomerAddress[]>("/auth/addresses"));
export const getCustomerSavedItems = cache(() => customerApiGet<CustomerSavedItem[]>("/auth/saved-items"));
export const getCustomerPayments = cache(() => customerApiGet<CustomerPayment[]>("/auth/payments"));
export const getCustomerSupportTickets = cache(() => customerApiGet<CustomerSupportTicket[]>("/auth/support"));

export const getAvailableCoupons = cache(async (): Promise<AvailableCoupon[]> => {
  const response = await fetch(`${API_V1}/coupons/available`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load available coupons (${response.status}).`);
  return (await response.json()) as AvailableCoupon[];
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
