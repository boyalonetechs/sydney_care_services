export default function MissionVisionSection() {
  return (
    <section className="w-full bg-brand-cream py-20 md:py-24">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[24px] bg-[#A8C3B2] p-8 sm:p-11">
            <p className="mb-4 text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
              Our mission
            </p>

            <p className="text-[16px] leading-[1.6] text-neutral-900 sm:text-[17px]">
              Our mission is to help older Australians live safely,
              independently and with dignity through personalised, compassionate
              care that respects their rights, preferences and cultural
              backgrounds while promoting wellbeing and meaningful community
              connections.
            </p>
          </div>

          <div className="rounded-[24px] bg-white p-8 sm:p-11">
            <p className="mb-4 text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
              Our vision
            </p>

            <p className="text-[16px] leading-[1.6] text-neutral-700 sm:text-[17px]">
              Our vision is to become a trusted home-based aged care provider in
              South Western Sydney, recognised for compassionate care, reliable
              services, professional personnel and an unwavering commitment to
              the dignity, rights and wellbeing of older Australians.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
