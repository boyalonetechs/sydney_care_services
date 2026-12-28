import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import RightsContentSection from "@/components/rights/RightsContentSection";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Your Rights | Sydney Care Services",
  description:
    "Understand your rights to access, correct, withdraw consent for and request deletion of the personal and health information we hold about you.",
};

export default function RightsAndSafetyPage() {
  return (
    <>
      <Navbar active={null} />
      <RightsContentSection />
      <AppointmentSection />
    </>
  );
}
