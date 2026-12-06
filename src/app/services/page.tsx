import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import ServicesHeroSection from "@/components/services/ServicesHeroSection";
import OurFocusSection from "@/components/services/OurFocusSection";
import EverydayServicesSection from "@/components/services/EverydayServicesSection";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Services | Sydney Care Services",
  description:
    "Personal care, domestic assistance, community participation, social support, respite care and meal preparation tailored to everyday life.",
};

export default function ServicesPage() {
  return (
    <>
      <Navbar active="services" />
      <ServicesHeroSection />
      <OurFocusSection />
      <EverydayServicesSection />
      <AppointmentSection />
    </>
  );
}
