export default function ServicesHeroSection() {
  return (
    <section className="w-full bg-brand-cream py-14 md:py-20">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Our services
              </span>
            </div>

            <h1 className="mb-6 text-[42px] leading-[1.08] font-medium tracking-[-0.02em] text-brand-dark sm:text-[52px] lg:text-[58px]">
              A New Chapter
              <br />
              of Comfort and
              <br />
              Love
            </h1>

            <p className="max-w-[460px] text-[15px] leading-[1.6] text-neutral-700 sm:text-[15.5px]">
              We believe every individual deserves to be seen, heard, and
              valued—regardless of age, background, or circumstance and shaped
              by the belief that true care.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[26px] bg-stone-200">
              <img
                src="https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1000&q=85"
                alt="Smiling caregiver supporting an older woman seated at a table"
                className="aspect-[4/4.3] w-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
