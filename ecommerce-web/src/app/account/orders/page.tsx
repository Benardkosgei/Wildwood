import { Package } from "lucide-react";
import Link from "next/link";
import { getCustomerOrders, requireCustomer } from "@/lib/auth-dal";
import { OrdersTable } from "./orders-table";

export default async function CustomerOrdersPage() {
  await requireCustomer("/account/orders");
  const orders = await getCustomerOrders();

  return (
    <div className="space-y-6">
      <header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">
          Customer account
        </p>
        <h1 className="mt-2 text-3xl font-bold">My orders</h1>
        <p className="mt-2 text-sm text-[#718071]">
          Track recent purchases and order status.
        </p>
      </header>

      {orders.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-10 text-center">
          <Package size={32} className="mx-auto text-[#718071]" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold">No orders yet</h2>
          <p className="mt-2 text-sm text-[#718071]">
            Your orders will appear here after you place one.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex rounded-full bg-[#173f35] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#245b4d]"
          >
            Browse products
          </Link>
        </section>
      ) : (
        <OrdersTable orders={orders} />
      )}
    </div>
  );
}
