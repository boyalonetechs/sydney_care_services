import Link from "next/link";
import CareHeartIcon from "@/components/CareHeartIcon";
import type { Service } from "@/data/services";

export default function ServiceDetail({ service }: { service: Service }) {
  return (
    <section className="w-full bg-brand-cream pt-10 pb-20 sm:pt-14 md:pt-16 lg:pb-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mx-auto max-w-[900px]">
          <div className="flex justify-center">
            <Link
              href="/services"
              className="group inline-flex items-center gap-2.5 rounded-full py-1 text-[15px] font-medium text-brand-dark transition-opacity hover:opacity-80 sm:text-lg"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-brand-sage bg-white/60 text-brand-dark transition-transform duration-200 group-hover:-translate-x-0.5">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m11 18-6-6 6-6" />
                </svg>
              </span>
              Back To Services
            </Link>
          </div>

          <div className="mt-7 text-center sm:mt-9">
            <h1 className="mx-auto max-w-[820px] text-[34px] leading-[1.12] font-semibold tracking-[-0.02em] text-brand-dark sm:text-[48px] lg:text-[60px] lg:leading-[72px]">
              {service.title}
            </h1>

            <p className="mx-auto mt-4 max-w-[560px] text-[16px] leading-[1.55] text-black/70 sm:mt-5 sm:text-[18px] lg:text-xl lg:leading-7">
              {service.description}
            </p>

            <div className="mt-7 flex justify-center sm:mt-9">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand-dark py-2.5 pr-2.5 pl-4 text-[16px] font-medium tracking-tight text-white transition-colors hover:bg-brand-darkHover sm:text-lg"
              >
                <span>Contact Us</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-[5px] bg-brand-cream text-brand-dark">
                  <CareHeartIcon className="h-3 w-3" />
                </span>
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-[900px] overflow-hidden rounded-[16px] bg-stone-200 sm:mt-12 sm:rounded-[20px]">
          <img
            src={service.image}
            alt={service.imageAlt}
            className="aspect-[4/3] w-full object-cover sm:aspect-[899/570]"
            style={{ objectPosition: service.imagePosition }}
          />
        </div>

        <div className="mx-auto mt-12 max-w-[900px] sm:mt-16 lg:mt-[70px]">
          <div className="flex flex-col gap-5 sm:gap-7">
            <h2 className="text-[26px] leading-[1.25] font-medium tracking-[-0.015em] text-brand-dark sm:text-[30px] sm:leading-10">
              About this care
            </h2>

            <p className="text-[17px] leading-[1.7] text-black/70 sm:text-[19px] lg:text-xl lg:leading-7">
              {service.about}
            </p>
          </div>

          <div className="mt-12 sm:mt-14">
            <h2 className="text-[26px] leading-[1.25] font-medium tracking-[-0.015em] text-brand-dark sm:text-[30px] sm:leading-10">
              What Can We Help With?
            </h2>

            <ul className="mt-6 flex flex-col gap-3.5 sm:mt-7">
              {service.helpItems.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-[17px] leading-[1.6] text-black/70 sm:text-[19px] sm:leading-7 lg:text-xl"
                >
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-sage/50 text-brand-dark">
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3 w-3"
                      aria-hidden="true"
                    >
                      <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                    </svg>
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
