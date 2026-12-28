import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import PoliciesHeroSection from "@/components/policies/PoliciesHeroSection";
import DocumentsSection from "@/components/policies/DocumentsSection";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Policies & Documents | Sydney Care Services",
  description:
    "Find the information you need to understand our approach, your rights and our processes.",
};

export default function PoliciesPage() {
  return (
    <>
      <Navbar active={null} />
      <main>
        <PoliciesHeroSection />
        <DocumentsSection />
      </main>
      <AppointmentSection />
    </>
  );
}
