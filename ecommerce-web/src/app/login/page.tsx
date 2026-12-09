import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { sanitizeRedirectPath } from "@/lib/auth-crypto";
import { getCurrentCustomer } from "@/lib/auth-dal";

type PageProps = {
  searchParams: Promise<{ next?: string; loggedOut?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  const { next, loggedOut, error } = await searchParams;
  const nextPath = sanitizeRedirectPath(next, "/account");

  const customer = await getCurrentCustomer();
  if (customer) {
    redirect(nextPath);
  }

  const registerHref =
    nextPath !== "/account"
      ? `/register?next=${encodeURIComponent(nextPath)}`
      : "/register";

  return (
    <AuthShell
      eyebrow="Customer account"
      title="Sign in to Wildwood"
      description="Access your account details, order history, and saved preferences."
      footer={
        <>
          New to Wildwood?{" "}
          <Link href={registerHref} className="font-bold text-[#173f35] underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm nextPath={nextPath} loggedOut={loggedOut === "1"} googleError={error === "google_failed"} />
    </AuthShell>
  );
}
