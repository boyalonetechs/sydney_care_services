import type { Metadata } from "next";
import { Suspense } from "react";
import VerifyEmail from "@/components/portal/VerifyEmail";

export const metadata: Metadata = {
  title: "Verify email | Client Portal | Sydney Care Services",
  description: "Verify your email address to activate your client portal.",
  robots: { index: false, follow: false },
};

function VerifyFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4">
      <div className="h-[560px] w-full max-w-[1080px] animate-pulse rounded-2xl border border-[#e1e5e1] bg-white/80" />
    </div>
  );
}

export default function PortalVerifyPage() {
  return (
    <Suspense fallback={<VerifyFallback />}>
      <VerifyEmail />
    </Suspense>
  );
}
