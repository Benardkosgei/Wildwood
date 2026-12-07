import { CheckoutClient } from "@/components/checkout/checkout-client";
import { getCurrentCustomer, getCustomerAddresses } from "@/lib/auth-dal";
import type { CustomerAddress } from "@/lib/auth-dal";

export default async function CheckoutPage() {
  const customer = await getCurrentCustomer();

  let addresses: CustomerAddress[] = [];
  if (customer) {
    try {
      addresses = await getCustomerAddresses();
    } catch {
      // non-critical — fall back to empty list
    }
  }

  return (
    <CheckoutClient
      initialCustomer={
        customer
          ? {
              email: customer.email,
              firstName: customer.firstName,
              lastName: customer.lastName,
              phone: customer.phone,
            }
          : null
      }
      savedAddresses={addresses}
    />
  );
}
