interface ValueItem {
  number: string;
  title: string;
  description: string;
  image: string;
  alt: string;
}

const VALUES: ValueItem[] = [
  {
    number: "01/",
    title: "Empowerment",
    description:
      "We support older people to make informed decisions, exercise choice and maintain control over their daily lives.",
    image:
      "https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=700&q=85",
    alt: "Caregiver supporting an older adult with reassurance and warmth",
  },
  {
    number: "02/",
    title: "Dignity",
    description:
      "We provide compassionate, respectful and inclusive care that values every individual's privacy, identity, culture and dignity without discrimination.",
    image:
      "https://images.unsplash.com/photo-1576765608866-5b51046452be?auto=format&fit=crop&w=700&q=85",
    alt: "Support worker speaking attentively with a woman seated in a wheelchair",
  },
  {
    number: "03/",
    title: "Respect",
    description:
      "We listen, value individual differences and encourage inclusive, respectful and culturally sensitive communication with everyone.",
    image:
      "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=700&q=85",
    alt: "Clinician assisting a seated woman with attentive care",
  },
  {
    number: "04/",
    title: "Trust",
    description:
      "We build trust through reliable service delivery, honest communication, consistent care arrangements and accountability for our actions.",
    image:
      "https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=700&q=85",
    alt: "Healthcare specialist smiling alongside an older gentleman using a walker",
  },
];

export default function OurValuesSection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-14 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Our values
              </span>
            </div>

            <h2 className="max-w-[500px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[42px]">
              Guided by Compassion, Driven by Respect, Committed to Excellence.
            </h2>
          </div>

          <p className="max-w-[500px] text-[15px] leading-[1.6] text-neutral-700 sm:text-[16px]">
            Our values define how we care, serve and connect with every
            individual, ensuring dignity, trust, kindness and respect remain at
            the heart of everything we do.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((item) => (
            <div key={item.number} className="flex flex-col gap-5">
              <div className="flex flex-1 flex-col rounded-[16px] bg-brand-cream p-6 sm:p-7">
                <span className="mb-4 text-[18px] font-medium text-brand-dark">
                  {item.number}
                </span>

                <h3 className="mb-3 text-[19px] font-medium tracking-[-0.01em] text-neutral-950">
                  {item.title}
                </h3>

                <p className="text-[13px] leading-[1.6] text-neutral-700">
                  {item.description}
                </p>
              </div>

              <div className="overflow-hidden rounded-[16px] bg-stone-200">
                <img
                  src={item.image}
                  alt={item.alt}
                  className="aspect-[3/3.4] w-full object-cover object-top"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
