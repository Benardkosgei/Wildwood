import { CheckoutClient } from "@/components/checkout/checkout-client";
import { getCurrentCustomer } from "@/lib/auth-dal";

export default async function CheckoutPage() {
  const customer = await getCurrentCustomer();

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
    />
  );
}
