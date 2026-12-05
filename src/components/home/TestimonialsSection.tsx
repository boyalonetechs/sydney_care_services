"use client";

import { useState } from "react";

interface Testimonial {
  quote: string;
  author: string;
  role: string;
  image: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      "What stands out most about this organisation is its consistency and professionalism. The caregivers are punctual, well-mannered and genuinely committed to their work. I no longer have to constantly worry about whether my father is receiving the attention and assistance he needs.",
    author: "James Anderson",
    role: "Family Member",
    image:
      "https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=900&q=85",
  },
  {
    quote:
      "From our very first conversation, the team took time to understand Mum's routines and preferences. Every visit feels unhurried, respectful and warm, which has made a world of difference to her confidence at home.",
    author: "Claire Mitchell",
    role: "Daughter & Carer",
    image:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=85",
  },
];

export default function TestimonialsSection() {
  const [activeIndex, setActiveIndex] = useState(0);

  const handlePrev = () => {
    setActiveIndex((prev) =>
      prev === 0 ? TESTIMONIALS.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) =>
      prev === TESTIMONIALS.length - 1 ? 0 : prev + 1
    );
  };

  const current = TESTIMONIALS[activeIndex];

  return (
    <section className="w-full bg-brand-cream py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-14 text-center">
          <div className="mb-3 flex items-center justify-center gap-3">
            <span className="h-[1.5px] w-7 bg-brand-gold" />
            <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
              Stories from our community
            </span>
          </div>

          <h2 className="text-[32px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px]">
            Kind words, shared with care
          </h2>
        </div>

        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[22px] bg-stone-200">
              <img
                src={current.image}
                alt={current.author}
                className="aspect-[4/3.6] w-full object-cover object-center"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <svg
                viewBox="0 0 48 36"
                fill="currentColor"
                className="mb-7 h-10 w-12 text-brand-dark"
                aria-hidden="true"
              >
                <path d="M11.6 36C4.9 36 0 31.1 0 23.8 0 13.4 7.7 4.4 18.8 0l2.6 4.7C13.7 8.1 9.8 13.2 9.2 18.4c1-.3 2.1-.5 3.2-.5 5.4 0 9.6 4.1 9.6 9.3 0 5.1-4.5 8.8-10.4 8.8zm26 0c-6.7 0-11.6-4.9-11.6-12.2C26 13.4 33.7 4.4 44.8 0l2.6 4.7c-7.7 3.4-11.6 8.5-12.2 13.7 1-.3 2.1-.5 3.2-.5 5.4 0 9.6 4.1 9.6 9.3 0 5.1-4.5 8.8-10.4 8.8z" />
              </svg>

              <blockquote className="mb-12 text-[19px] leading-[1.55] font-normal tracking-[-0.01em] text-neutral-900 sm:text-[21px]">
                {current.quote}
              </blockquote>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[24px] leading-tight font-normal tracking-[-0.015em] text-brand-dark sm:text-[26px]">
                  {current.author}
                </p>
                <p className="mt-1 text-[13px] text-neutral-600">
                  {current.role}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous testimonial"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 bg-white text-brand-dark transition-colors hover:border-brand-dark hover:bg-brand-dark hover:text-white"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M15 10H5" />
                    <path d="M9 6l-4 4 4 4" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next testimonial"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 bg-white text-brand-dark transition-colors hover:border-brand-dark hover:bg-brand-dark hover:text-white"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M5 10h10" />
                    <path d="M11 6l4 4-4 4" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
