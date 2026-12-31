import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/portal/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | Client Portal | Sydney Care Services",
  description: "Sign in to your Sydney Care Services client portal.",
  robots: { index: false, follow: false },
};

function LoginFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4">
      <div className="h-[560px] w-full max-w-[1080px] animate-pulse rounded-2xl border border-[#e1e5e1] bg-white/80" />
    </div>
  );
}

export default function PortalLoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </Suspense>
  );
}
