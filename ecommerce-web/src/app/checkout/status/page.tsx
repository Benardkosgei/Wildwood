import { OrderStatusClient } from "@/components/checkout/order-status-client";

type PageProps = {
  searchParams: Promise<{ order?: string; token?: string }>;
};

export default async function CheckoutStatusPage({ searchParams }: PageProps) {
  const { order = "", token = "" } = await searchParams;
  return <OrderStatusClient orderNumber={order} orderToken={token} />;
}
