import Hero from "@/components/home/page";
import WelcomeSection from "@/components/home/WelcomeSection";
import ServicesSection from "@/components/home/ServicesSection";
import WhyChooseUsSection from "@/components/home/WhyChooseUsSection";
import ProcessSection from "@/components/home/ProcessSection";
import ServiceAreaSection from "@/components/home/ServiceAreaSection";
import ActionCardsSection from "@/components/home/ActionCardsSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import TeamSection from "@/components/home/TeamSection";
import BlogSection from "@/components/home/BlogSection";
import WellnessCtaBanner from "@/components/home/WellnessCtaBanner";
import EnquiryCtaSection from "@/components/home/EnquiryCtaSection";

export default function Home() {
  return (
    <>
      <Hero />
      <WelcomeSection />
      <ServicesSection />
      <WhyChooseUsSection />
      <ProcessSection />
      <ServiceAreaSection />
      <ActionCardsSection />
      <TestimonialsSection />
      <TeamSection />
      <BlogSection />
      <WellnessCtaBanner />
      <EnquiryCtaSection />
    </>
  );
}
