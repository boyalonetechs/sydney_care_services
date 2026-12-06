export default function AboutTeamBanner() {
  return (
    <section className="w-full bg-[#A8C3B2] py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                About our team
              </span>
            </div>

            <h2 className="max-w-[430px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[42px]">
              More Than Care, We&apos;re Family.
            </h2>
          </div>

          <div className="lg:col-span-6">
            <p className="max-w-[540px] text-[15px] leading-[1.65] text-neutral-800/85 sm:text-[15.5px]">
              Together, we embrace every milestone, face challenges with
              compassion and create a supportive environment where clients,
              families and caregivers feel valued, respected and empowered. Our
              shared commitment makes a meaningful difference in every life we
              touch.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
