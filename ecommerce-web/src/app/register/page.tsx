import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { sanitizeRedirectPath } from "@/lib/auth-crypto";
import { getCurrentCustomer } from "@/lib/auth-dal";

type PageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function RegisterPage({ searchParams }: PageProps) {
  const { next } = await searchParams;
  const nextPath = sanitizeRedirectPath(next, "/account");

  const customer = await getCurrentCustomer();
  if (customer) {
    redirect(nextPath);
  }

  const loginHref =
    nextPath !== "/account"
      ? `/login?next=${encodeURIComponent(nextPath)}`
      : "/login";

  return (
    <AuthShell
      eyebrow="Create account"
      title="Join Wildwood"
      description="Create your customer account to manage your profile and track your orders."
      footer={
        <>
          Already have an account?{" "}
          <Link href={loginHref} className="font-bold text-[#173f35] underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm nextPath={nextPath} />
    </AuthShell>
  );
}
