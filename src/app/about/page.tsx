import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import AboutHeroSection from "@/components/about/AboutHeroSection";
import OurStorySection from "@/components/about/OurStorySection";
import MissionVisionSection from "@/components/about/MissionVisionSection";
import OurValuesSection from "@/components/about/OurValuesSection";
import AppointmentSection from "@/components/about/AppointmentSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import TeamSection from "@/components/home/TeamSection";

export const metadata: Metadata = {
  title: "About Us | Sydney Care Services",
  description:
    "Compassionate, reliable and respectful care that promotes dignity, independence and wellbeing.",
};

export default function AboutPage() {
  return (
    <>
      <Navbar active="about" />
      <AboutHeroSection />
      <OurStorySection />
      <MissionVisionSection />
      <OurValuesSection />
      <TeamSection />
      <AppointmentSection />
    </>
  );
}
