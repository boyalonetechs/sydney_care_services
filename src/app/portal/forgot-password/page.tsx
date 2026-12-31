import type { Metadata } from "next";
import ForgotPasswordForm from "@/components/portal/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password | Client Portal | Sydney Care Services",
  description: "Request a password reset link for your client portal.",
  robots: { index: false, follow: false },
};

export default function PortalForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
