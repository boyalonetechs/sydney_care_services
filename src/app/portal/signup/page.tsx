import type { Metadata } from "next";
import SignupForm from "@/components/portal/SignupForm";

export const metadata: Metadata = {
  title: "Create account | Client Portal | Sydney Care Services",
  description: "Create your Sydney Care Services client portal account.",
  robots: { index: false, follow: false },
};

export default function PortalSignupPage() {
  return <SignupForm />;
}
