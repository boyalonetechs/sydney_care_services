import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import ServiceDetail from "@/components/services/ServiceDetail";
import AppointmentSection from "@/components/about/AppointmentSection";
import { SERVICES, getServiceBySlug } from "@/data/services";

interface ServicePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return SERVICES.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({
  params,
}: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);

  if (!service) {
    return {
      title: "Service Not Found | Sydney Care Services",
    };
  }

  return {
    title: `${service.title} | Sydney Care Services`,
    description: service.description,
  };
}

export default async function ServiceDetailPage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);

  if (!service) {
    notFound();
  }

  return (
    <>
      <Navbar active="services" />
      <main>
        <ServiceDetail service={service} />
      </main>
      <AppointmentSection defaultService={service.title} />
    </>
  );
}
