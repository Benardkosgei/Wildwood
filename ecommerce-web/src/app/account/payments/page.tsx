import Link from "next/link";
import { CreditCard } from "lucide-react";
import { getCustomerPayments, requireCustomer } from "@/lib/auth-dal";

function money(amount: string, currency: string) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(amount));
}

export default async function CustomerPaymentsPage() {
  await requireCustomer("/account/payments");
  const payments = await getCustomerPayments();
  return <div className="space-y-6"><header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">Customer account</p><h1 className="mt-2 text-3xl font-bold">Payments</h1><p className="mt-2 text-sm text-[#718071]">View payment records linked to your orders.</p></header>{payments.length ? <div className="overflow-x-auto rounded-2xl border border-[#dfe4dc] bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b border-[#edf0ea] text-xs uppercase tracking-wide text-[#718071]"><tr><th className="px-5 py-4">Payment</th><th className="px-5 py-4">Order</th><th className="px-5 py-4">Date</th><th className="px-5 py-4">Status</th><th className="px-5 py-4 text-right">Amount</th></tr></thead><tbody className="divide-y divide-[#edf0ea]">{payments.map((payment) => <tr key={payment.id}><td className="px-5 py-4"><p className="font-bold">{payment.reference}</p><p className="mt-1 text-xs text-[#718071]">{payment.channel || "Payment"}</p></td><td className="px-5 py-4"><Link href="/account/orders" className="font-semibold text-[#173f35] underline underline-offset-2">{payment.order.orderNumber}</Link></td><td className="px-5 py-4 text-[#536154]">{new Date(payment.createdAt).toLocaleDateString()}</td><td className="px-5 py-4"><span className="rounded-full bg-[#edf1e9] px-3 py-1.5 text-xs font-bold text-[#315a43]">{payment.status.replace(/_/g, " ")}</span></td><td className="px-5 py-4 text-right font-bold">{money(payment.amount, payment.currency)}</td></tr>)}</tbody></table></div> : <section className="rounded-2xl border border-dashed border-[#ccd4c8] bg-white p-8 text-center"><CreditCard size={28} className="mx-auto text-[#718071]" /><h2 className="mt-3 text-lg font-bold">No payment records yet</h2><p className="mt-2 text-sm text-[#718071]">Payments will appear here when you have orders.</p><Link href="/account/orders" className="mt-5 inline-flex rounded-full border border-[#cfd7cb] px-5 py-3 text-sm font-bold text-[#173f35]">View orders</Link></section>}</div>;
}
