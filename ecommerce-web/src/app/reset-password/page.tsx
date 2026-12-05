import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: PageProps) {
  const { token = "" } = await searchParams;

  return (
    <AuthShell
      eyebrow="Password recovery"
      title="Choose a new password"
      description="Set a strong new password for your Wildwood customer account."
      footer={
        <>
          Back to{" "}
          <Link href="/login" className="font-bold text-[#173f35] underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
