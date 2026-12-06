import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import ContactPageSection from "@/components/contact/ContactPageSection";
import DedicatedSupportSection from "@/components/contact/DedicatedSupportSection";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Contact Us | Sydney Care Services",
  description:
    "Get in touch with Sydney Care Services for questions, support or feedback. Our team is here to listen.",
};

export default function ContactPage() {
  return (
    <>
      <Navbar active="contact" />
      <ContactPageSection />
      <DedicatedSupportSection />
      <AppointmentSection />
    </>
  );
}
