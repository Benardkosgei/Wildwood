import Link from "next/link";
import { ArrowRight, Package, ShieldCheck, UserRound } from "lucide-react";
import { ChangePasswordForm, ProfileSettingsForm } from "@/components/auth/account-forms";
import { getCustomerOrders, requireCustomer } from "@/lib/auth-dal";

export default async function AccountPage() {
  const customer = await requireCustomer("/account");
  const orders = await getCustomerOrders();
  const latestOrder = orders[0];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">My account</h1>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/account/orders" className="group rounded-2xl border border-[#dfe4dc] bg-white p-5 transition hover:border-[#9eae9b]">
          <div className="flex items-start justify-between gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]"><Package size={19} aria-hidden="true" /></span>
            <ArrowRight size={18} className="text-[#718071] transition group-hover:translate-x-1" aria-hidden="true" />
          </div>
          <p className="mt-4 text-lg font-bold">My orders</p>
          <p className="mt-1 text-sm text-[#718071]">{customer.ordersCount} order{customer.ordersCount === 1 ? "" : "s"} placed</p>
          {latestOrder && <p className="mt-3 text-xs text-[#536154]">Latest: {latestOrder.orderNumber} · {latestOrder.status.replace(/_/g, " ")}</p>}
        </Link>
        <Link href="/account/addresses" className="group rounded-2xl border border-[#dfe4dc] bg-white p-5 transition hover:border-[#9eae9b]">
          <div className="flex items-start justify-between gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]"><UserRound size={19} aria-hidden="true" /></span>
            <ArrowRight size={18} className="text-[#718071] transition group-hover:translate-x-1" aria-hidden="true" />
          </div>
          <p className="mt-4 text-lg font-bold">My addresses</p>
          <p className="mt-1 text-sm text-[#718071]">Manage delivery and billing addresses.</p>
        </Link>
      </section>

      <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
        <div className="flex items-center gap-3 border-b border-[#edf0ea] pb-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]"><UserRound size={19} aria-hidden="true" /></span>
          <div>
            <h2 className="text-lg font-bold">Profile details</h2>
            <p className="text-xs text-[#718071]">Keep your contact information up to date.</p>
          </div>
        </div>
        <div className="mt-5"><ProfileSettingsForm customer={customer} /></div>
      </section>

      <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
        <div className="flex items-center gap-3 border-b border-[#edf0ea] pb-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]"><ShieldCheck size={19} aria-hidden="true" /></span>
          <div>
            <h2 className="text-lg font-bold">Password &amp; security</h2>
            <p className="text-xs text-[#718071]">Update your password to keep your account secure.</p>
          </div>
        </div>
        <div className="mt-5"><ChangePasswordForm /></div>
      </section>
    </div>
  );
}
