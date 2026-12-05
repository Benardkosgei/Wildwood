import Link from "next/link";
import { LogOut, Package, ShieldCheck, UserRound } from "lucide-react";
import { logoutAction } from "@/app/actions/customer-auth";
import { ChangePasswordForm, ProfileSettingsForm } from "@/components/auth/account-forms";
import { getCustomerOrders, requireCustomer } from "@/lib/auth-dal";

function formatMoney(amount: string, currency: string) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export default async function AccountPage() {
  const customer = await requireCustomer("/account");
  const orders = await getCustomerOrders();
  const fullName = [customer.firstName, customer.lastName].filter(Boolean).join(" ") || "Customer";

  return (
    <main className="bg-[#f7f8f4] px-5 py-10 text-[#172117]">
      <div className="mx-auto max-w-[1180px] space-y-6">
        <section className="flex flex-col justify-between gap-5 rounded-[28px] border border-[#dfe4dc] bg-white p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">Customer account</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Welcome back, {fullName}</h1>
            <p className="mt-1 text-sm text-[#647064]">{customer.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/shop"
              className="rounded-full border border-[#cfd7cb] px-5 py-2.5 text-sm font-bold text-[#173f35] transition hover:border-[#173f35] hover:bg-[#f2f5ee]"
            >
              Browse products
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-[#173f35] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#245b4d]"
              >
                <LogOut size={16} aria-hidden="true" />
                Sign out
              </button>
            </form>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
            <div className="flex items-center gap-3 border-b border-[#edf0ea] pb-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]">
                <UserRound size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold">Profile details</h2>
                <p className="text-xs text-[#718071]">Keep your contact information up to date.</p>
              </div>
            </div>
            <div className="mt-5">
              <ProfileSettingsForm customer={customer} />
            </div>
          </section>

          <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
            <div className="flex items-center gap-3 border-b border-[#edf0ea] pb-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]">
                <ShieldCheck size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold">Password &amp; security</h2>
                <p className="text-xs text-[#718071]">Update your password anytime to keep your account secure.</p>
              </div>
            </div>
            <div className="mt-5">
              <ChangePasswordForm />
            </div>
          </section>
        </div>

        <section className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3 border-b border-[#edf0ea] pb-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf1e9] text-[#173f35]">
                <Package size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold">Recent orders</h2>
                <p className="text-xs text-[#718071]">
                  {customer.ordersCount === 0
                    ? "You haven't placed an order yet."
                    : `${customer.ordersCount} order${customer.ordersCount === 1 ? "" : "s"} placed`}
                </p>
              </div>
            </div>
          </div>

          {orders.length > 0 ? (
            <div className="mt-4 divide-y divide-[#edf0ea]">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-2 py-4 text-sm sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-bold text-[#172117]">{order.orderNumber}</p>
                    <p className="text-xs text-[#718071]">
                      {new Date(order.createdAt).toLocaleDateString()} · {order._count.items} item
                      {order._count.items === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="rounded-full bg-[#edf1e9] px-3 py-1 text-xs font-bold text-[#173f35]">
                      {order.status.replace(/_/g, " ")}
                    </span>
                    <span className="font-bold text-[#173f35]">
                      {formatMoney(order.payableTotal, order.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-[#ccd4c8] bg-[#f7f8f4] p-6 text-center">
              <p className="text-sm text-[#647064]">No orders yet. Explore our outdoor collection when you&apos;re ready.</p>
              <Link
                href="/shop"
                className="mt-4 inline-block rounded-full bg-[#173f35] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#245b4d]"
              >
                Start shopping
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
