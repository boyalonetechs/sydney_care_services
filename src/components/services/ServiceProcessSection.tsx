import { Fragment } from "react";

const PROCESS_STEPS = [
  {
    number: "01",
    title: "Enquiry",
    description: "Tell us what you’re looking for.",
    growClass: "xl:grow-[238]",
  },
  {
    number: "02",
    title: "Conversation",
    description: "We listen and explore service fit.",
    growClass: "xl:grow-[257]",
  },
  {
    number: "03",
    title: "Care planning",
    description: "Together, we shape your support.",
    growClass: "xl:grow-[267]",
  },
  {
    number: "04",
    title: "Ongoing support",
    description: "Care begins, with regular check-ins.",
    growClass: "xl:grow-[288]",
  },
];

export default function ServiceProcessSection() {
  return (
    <section className="w-full bg-brand-cream pt-14 pb-16 sm:pt-16 sm:pb-20 lg:pt-[100px] lg:pb-[100px]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="max-w-[600px]">
            <div className="flex items-center gap-3">
              <img
                src="/services/accent-line.svg"
                alt=""
                width={35}
                height={2}
                className="h-[2px] w-[35px] shrink-0"
              />
              <span className="text-[14px] leading-5 font-medium tracking-[0.1px] text-brand-dark sm:text-[16px] lg:text-[18px]">
                GETTING STARTED
              </span>
            </div>

            <h2 className="mt-[30px] text-[30px] leading-[1.15] font-normal text-brand-dark sm:text-[34px] lg:text-[40px] lg:leading-[44px]">
              A simple, supportive process
            </h2>
          </div>

          <p className="max-w-[570px] text-[17px] leading-[1.6] font-normal text-black/70 sm:text-[19px] lg:text-[22px] lg:leading-7">
            We explain each step clearly, so you always know what happens next.
          </p>
        </div>

        <div className="mt-10 lg:mt-[70px]">
          <img
            src="/services/divider.svg"
            alt=""
            width={1300}
            height={1}
            className="block h-px w-full"
          />
        </div>

        <ol className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 xl:mt-[70px] xl:flex xl:items-start xl:gap-0">
          {PROCESS_STEPS.map((step, index) => (
            <Fragment key={step.number}>
              <li className={`${step.growClass} xl:basis-0`}>
                <div className="flex h-[60px] w-[60px] items-center justify-center rounded-[10px] bg-[#a8c3ae] text-[28px] leading-9 font-normal text-brand-dark">
                  {step.number}
                </div>

                <h3 className="mt-5 text-[24px] leading-9 font-normal text-black sm:text-[28px]">
                  {step.title}
                </h3>

                <p className="mt-[15px] text-[15px] leading-6 font-normal tracking-[0.5px] text-black sm:text-[16px]">
                  {step.description}
                </p>
              </li>

              {index < PROCESS_STEPS.length - 1 && (
                <li
                  aria-hidden="true"
                  className="hidden shrink-0 xl:mx-[30px] xl:mt-[17px] xl:block"
                >
                  <img
                    src="/services/icon-arrow-right.svg"
                    alt=""
                    width={20}
                    height={20}
                    className="h-5 w-5"
                  />
                </li>
              )}
            </Fragment>
          ))}
        </ol>
      </div>
    </section>
  );
}
