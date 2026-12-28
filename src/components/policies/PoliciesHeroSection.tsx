export default function PoliciesHeroSection() {
  return (
    <section className="w-full bg-brand-cream pt-14 pb-16 sm:pt-16 sm:pb-20 lg:pt-[123px] lg:pb-[110px]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
        <div className="mx-auto max-w-[941px] text-center">
          <div className="flex items-center justify-center gap-3">
            <img
              src="/common/accent-line.svg"
              alt=""
              width={35}
              height={2}
              className="h-[2px] w-[35px] shrink-0"
            />
            <span className="text-[14px] leading-5 font-medium tracking-[0.1px] text-brand-dark sm:text-[16px] lg:text-[18px]">
              RESOURCE CENTER
            </span>
          </div>

          <h1 className="mt-[30px] text-[42px] leading-[1.06] font-semibold text-brand-dark sm:text-[56px] md:text-[68px] lg:text-[85px] lg:leading-[82px]">
            Policies and important documents
          </h1>

          <p className="mx-auto mt-5 max-w-[790px] text-[17px] leading-[1.55] font-normal text-black/80 sm:text-[19px] lg:text-[22px] lg:leading-7">
            Find the information you need to understand our approach, your
            rights and our processes.
          </p>
        </div>
      </div>
    </section>
  );
}
