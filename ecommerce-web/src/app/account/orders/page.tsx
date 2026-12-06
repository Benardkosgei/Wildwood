import Link from "next/link";
import { Package } from "lucide-react";
import { getCustomerOrders, requireCustomer } from "@/lib/auth-dal";

function money(amount: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(amount));
}

export default async function CustomerOrdersPage() {
  await requireCustomer("/account/orders");
  const orders = await getCustomerOrders();
  return (
    <div className="space-y-6">
      <header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">Customer account</p>
        <h1 className="mt-2 text-3xl font-bold">My orders</h1>
        <p className="mt-2 text-sm text-[#718071]">Track recent purchases and order status.</p>
      </header>
      {orders.length ? <div className="space-y-3">{orders.map((order) => (
        <Link href={`/account/orders/${order.id}`} key={order.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:flex-row sm:items-center hover:border-[#74894a]">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]"><Package size={19} aria-hidden="true" /></span>
            <div><h2 className="font-bold">{order.orderNumber}</h2><p className="mt-1 text-sm text-[#718071]">{new Date(order.createdAt).toLocaleDateString()} · {order._count.items} item{order._count.items === 1 ? "" : "s"}</p></div>
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end"><span className="rounded-full bg-[#edf1e9] px-3 py-1.5 text-xs font-bold text-[#315a43]">{order.status.replace(/_/g, " ")}</span><span className="font-bold">{money(order.payableTotal, order.currency)}</span></div>
        </Link>
      ))}</div> : <section className="rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-8 text-center"><Package size={28} className="mx-auto text-[#718071]" /><h2 className="mt-3 text-lg font-bold">No orders yet</h2><p className="mt-2 text-sm text-[#718071]">Your orders will appear here after you place an order.</p><Link href="/shop" className="mt-5 inline-flex rounded-full bg-[#173f35] px-5 py-3 text-sm font-bold text-white">Browse products</Link></section>}
    </div>
  );
}
