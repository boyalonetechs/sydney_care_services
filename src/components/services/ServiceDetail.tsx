import Link from "next/link";
import type { Service } from "@/data/services";

export default function ServiceDetail({ service }: { service: Service }) {
  return (
    <section className="w-full bg-brand-cream pt-10 pb-16 sm:pt-14 md:pt-16 lg:pt-[119px] lg:pb-[84px]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
        <div className="mx-auto flex max-w-[899px] flex-col items-center text-center">
          <Link
            href="/services"
            className="inline-flex items-center gap-[11px] text-[16px] leading-5 font-medium tracking-[0.1px] text-brand-dark transition-opacity hover:opacity-80 sm:text-[18px]"
          >
            <img
              src="/services/icon-arrow-left-square.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0"
            />
            <span>Back To Services</span>
          </Link>

          <h1 className="mt-[26px] max-w-[900px] text-[36px] leading-[1.16] font-semibold text-brand-dark sm:text-[48px] md:text-[56px] lg:text-[64px] lg:leading-[72px]">
            {service.title}
          </h1>

          <p className="mt-5 max-w-[760px] text-[17px] leading-[1.55] font-normal text-black/80 sm:text-[19px] lg:text-[22px] lg:leading-7">
            {service.description}
          </p>

          <Link
            href="/contact"
            className="mt-[30px] inline-flex items-center gap-[6px] rounded-[10px] bg-brand-dark px-[10px] py-[12px] text-[16px] leading-5 font-medium tracking-[0.1px] text-white transition-colors hover:bg-brand-darkHover sm:text-[18px]"
          >
            <span>Contact Us</span>
            <span className="flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-[5px] bg-brand-cream">
              <img
                src="/services/icon-heart.svg"
                alt=""
                width={12}
                height={12}
                className="h-3 w-3"
              />
            </span>
          </Link>
        </div>

        <div className="mx-auto mt-8 max-w-[899px] overflow-hidden rounded-[16px] bg-stone-200 sm:mt-10 sm:rounded-[20px] lg:mt-[60px]">
          <img
            src={service.image}
            alt={service.imageAlt}
            width={899}
            height={570}
            className="aspect-[899/570] w-full object-cover"
          />
        </div>

        <div className="mx-auto mt-12 max-w-[899px] sm:mt-16 lg:mt-[70px]">
          <div className="flex flex-col gap-5 sm:gap-7 lg:gap-[30px]">
            <h2 className="text-[26px] leading-[1.25] font-medium text-black sm:text-[28px] lg:text-[32px] lg:leading-10">
              About this care
            </h2>

            <p className="text-[17px] leading-[1.7] font-normal text-black/70 sm:text-[19px] md:text-[20px] lg:text-[22px] lg:leading-7">
              {service.about}
            </p>
          </div>

          <div
            className="mt-8 w-full sm:mt-10 lg:mt-[30px]"
            style={{ maxWidth: `${service.helpMaxWidth}px` }}
          >
            <h2 className="text-[26px] leading-[1.25] font-medium text-black sm:text-[28px] lg:text-[32px] lg:leading-10">
              What Can We Help With?
            </h2>

            <ul className="mt-5 list-disc space-y-[15px] pl-[33px] text-[17px] leading-[1.7] font-normal text-black/70 sm:mt-6 sm:text-[19px] lg:mt-[30px] lg:text-[22px] lg:leading-7">
              {service.helpItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
