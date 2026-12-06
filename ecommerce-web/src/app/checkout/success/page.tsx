import { OrderStatusClient } from "@/components/checkout/order-status-client";

type PageProps = {
  searchParams: Promise<{ order?: string; token?: string; session_id?: string }>;
};

export default async function CheckoutSuccessPage({ searchParams }: PageProps) {
  const { order = "", token = "", session_id } = await searchParams;
  return <OrderStatusClient orderNumber={order} orderToken={token} sessionId={session_id} />;
}
