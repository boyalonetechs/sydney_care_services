import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import BlogArchivePage from "@/components/blog/BlogArchivePage";
import AppointmentSection from "@/components/about/AppointmentSection";

export const metadata: Metadata = {
  title: "Blog | Sydney Care Services",
  description:
    "Explore expert advice, inspiring stories, and the latest updates on senior care, wellness, and meaningful living.",
};

export default function BlogPage() {
  return (
    <>
      <Navbar active="blog" />
      <BlogArchivePage />
      <AppointmentSection />
    </>
  );
}
