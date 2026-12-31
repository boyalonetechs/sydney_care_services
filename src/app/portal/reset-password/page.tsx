import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPasswordForm from "@/components/portal/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password | Client Portal | Sydney Care Services",
  description: "Choose a new password for your client portal account.",
  robots: { index: false, follow: false },
};

function ResetFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4">
      <div className="h-[560px] w-full max-w-[1080px] animate-pulse rounded-2xl border border-[#e1e5e1] bg-white/80" />
    </div>
  );
}

export default function PortalResetPasswordPage() {
  return (
    <Suspense fallback={<ResetFallback />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
