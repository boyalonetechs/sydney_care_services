import type { Metadata } from "next";
import { Suspense } from "react";
import AcceptInvitation from "@/components/team/AcceptInvitation";

export const metadata: Metadata = {
  title: "Accept team invitation | Sydney Care Services",
  description: "Accept your invitation to join the Sydney Care Services team.",
  robots: { index: false, follow: false },
};

function AcceptFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f5f2] px-4">
      <div className="h-[320px] w-full max-w-[480px] animate-pulse rounded-2xl border border-[#e1e5e1] bg-white/80" />
    </div>
  );
}

export default function TeamAcceptPage() {
  return (
    <Suspense fallback={<AcceptFallback />}>
      <AcceptInvitation />
    </Suspense>
  );
}
