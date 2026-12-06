import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import TeamHeroSection from "@/components/team/TeamHeroSection";
import AboutTeamBanner from "@/components/team/AboutTeamBanner";
import TeamValuesSection from "@/components/team/TeamValuesSection";
import TeamDirectorySection from "@/components/team/TeamDirectorySection";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Our Team | Sydney Care Services",
  description:
    "Meet the skilled and compassionate professionals delivering excellence and building trust with every client we serve.",
};

export default function TeamPage() {
  return (
    <>
      <Navbar active="team" />
      <TeamHeroSection />
      <AboutTeamBanner />
      <TeamValuesSection />
      <TeamDirectorySection />
      <AppointmentSection />
    </>
  );
}
