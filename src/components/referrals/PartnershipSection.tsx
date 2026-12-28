import Link from "next/link";

export default function PartnershipSection() {
  return (
    <section className="w-full bg-white py-16 md:py-20 lg:py-[100px]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
          <div className="max-w-[770px]">
            <div className="flex items-center gap-3">
              <img
                src="/common/accent-line.svg"
                alt=""
                width={35}
                height={2}
                className="h-[2px] w-[35px] shrink-0"
              />
              <span className="text-[14px] leading-5 font-medium tracking-[0.1px] text-brand-dark sm:text-[16px] lg:text-[18px]">
                PARTNERSHIP
              </span>
            </div>

            <h2 className="mt-6 text-[34px] leading-[1.1] font-semibold text-brand-dark sm:text-[44px] lg:mt-[40px] lg:text-[64px] lg:leading-[63px]">
              Let’s build stronger local support pathways.
            </h2>

            <p className="mt-6 max-w-[714px] text-[17px] leading-[1.55] font-normal text-black/70 sm:text-[19px] lg:mt-[30px] lg:text-[22px] lg:leading-7">
              We welcome conversations with healthcare, community and referral
              organisations about coordinated care and partnership
              opportunities.
            </p>
          </div>

          <Link
            href="/contact"
            className="inline-flex h-12 w-fit shrink-0 items-center justify-center rounded-[10px] bg-brand-dark px-5 text-[16px] leading-5 font-medium tracking-[0.1px] text-white transition-colors hover:bg-brand-darkHover sm:text-[18px] lg:w-[206px]"
          >
            Discuss A Partnership
          </Link>
        </div>
      </div>
    </section>
  );
}
