import { AddressBook } from "@/components/account/address-book";
import { getCustomerAddresses, requireCustomer } from "@/lib/auth-dal";

export default async function CustomerAddressesPage() {
  await requireCustomer("/account/addresses");
  const addresses = await getCustomerAddresses();
  return <div className="space-y-6"><header className="rounded-[24px] border border-[#dfe4dc] bg-white p-6 sm:p-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#657d45]">Customer account</p><h1 className="mt-2 text-3xl font-bold">My addresses</h1><p className="mt-2 text-sm text-[#718071]">Manage your saved shipping and billing addresses.</p></header><AddressBook addresses={addresses} /></div>;
}
