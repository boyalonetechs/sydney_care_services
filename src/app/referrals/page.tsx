import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import ReferralHeroSection from "@/components/referrals/ReferralHeroSection";
import PartnershipSection from "@/components/referrals/PartnershipSection";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Referrals | Sydney Care Services",
  description:
    "Straightforward referrals for families, coordinators, clinicians and community partners.",
};

export default function ReferralsPage() {
  return (
    <>
      <Navbar active={null} />
      <main>
        <ReferralHeroSection />
        <PartnershipSection />
      </main>
      <AppointmentSection />
    </>
  );
}
