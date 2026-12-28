import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import ServiceDetail from "@/components/services/ServiceDetail";
import ServiceProcessSection from "@/components/services/ServiceProcessSection";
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

function ServicePageFallback() {
  return (
    <main aria-hidden="true">
      <section className="w-full bg-brand-cream pt-10 pb-16 sm:pt-14 md:pt-16 lg:pt-[119px] lg:pb-[84px]">
        <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
          <div className="mx-auto flex max-w-[899px] flex-col items-center">
            <div className="h-7 w-40 rounded-full bg-stone-200/80" />
            <div className="mt-[26px] h-12 w-full max-w-[620px] rounded-xl bg-stone-200/80 sm:h-16" />
            <div className="mt-5 h-5 w-full max-w-[560px] rounded-full bg-stone-200/70" />
            <div className="mt-[30px] h-11 w-36 rounded-[10px] bg-stone-200/80" />
          </div>
          <div className="mx-auto mt-8 aspect-[899/570] max-w-[899px] rounded-[16px] bg-stone-200/70 sm:mt-10 sm:rounded-[20px] lg:mt-[60px]" />
        </div>
      </section>
    </main>
  );
}

async function ServicePageContent({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);

  if (!service) {
    notFound();
  }

  return (
    <>
      <main>
        <ServiceDetail service={service} />
        <ServiceProcessSection />
      </main>
      <AppointmentSection defaultService={service.title} />
    </>
  );
}

export default function ServiceDetailPage({ params }: ServicePageProps) {
  return (
    <>
      <Navbar active="services" />
      <Suspense fallback={<ServicePageFallback />}>
        <ServicePageContent params={params} />
      </Suspense>
    </>
  );
}
