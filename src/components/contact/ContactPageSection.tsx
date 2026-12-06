"use client";

import { FormEvent, useState } from "react";

export default function ContactPageSection() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!firstName.trim() || !email.trim() || !message.trim()) return;
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setMessage("");
  };

  return (
    <main className="w-full bg-brand-cream">
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-[1240px] px-6 md:px-12">
          <div className="mx-auto mb-14 max-w-[660px] text-center">
            <div className="mb-3 flex items-center justify-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Contact us
              </span>
            </div>

            <h1 className="text-[38px] leading-[1.12] font-medium tracking-[-0.02em] text-brand-dark sm:text-[48px] lg:text-[52px]">
              Get in Touch with Us
            </h1>

            <p className="mx-auto mt-3.5 max-w-[490px] text-[14.5px] leading-[1.6] text-neutral-700 sm:text-[15px]">
              Whether you have questions, need support, or just want to share
              feedback, our team is here to listen.
            </p>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-8 rounded-[28px] bg-white p-6 shadow-[0_14px_40px_rgba(30,82,69,0.04)] sm:p-10 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-between py-2 lg:col-span-5">
              <div>
                <h2 className="text-[28px] leading-[1.2] font-medium tracking-[-0.015em] text-neutral-950 sm:text-[32px]">
                  Our Team is highly dedicated to help you with your queries.
                </h2>

                <p className="mt-5 max-w-[410px] text-[14.5px] leading-[1.65] text-neutral-600">
                  We understand that every question comes from a place of
                  concern, love, and hope. That&apos;s why we respond not just
                  with answers, but with empathy, clarity, and genuine care.
                </p>
              </div>

              <div className="mt-12 pt-4">
                <blockquote className="max-w-[390px] text-[15px] leading-[1.55] font-normal text-neutral-900">
                  &ldquo;Exceptional, compassionate care that gave our family
                  peace of mind. Highly recommend their professional
                  team!&rdquo;
                </blockquote>

                <div className="mt-5 flex items-center gap-3.5">
                  <img
                    src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=160&q=85"
                    alt="Dr. Olivia Bennett"
                    className="h-11 w-11 rounded-full object-cover object-top"
                  />
                  <div>
                    <p className="text-[14px] font-medium text-neutral-950">
                      Dr. Olivia Bennett
                    </p>
                    <p className="text-[11.5px] text-neutral-500">
                      Senior Clinical Care Specialist, RN
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[22px] bg-[#FAF9F5] p-6 sm:p-8 lg:col-span-7">
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contactFirstName"
                      className="block text-[13px] font-medium text-neutral-900"
                    >
                      First Name
                    </label>
                    <input
                      id="contactFirstName"
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                      className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contactLastName"
                      className="block text-[13px] font-medium text-neutral-900"
                    >
                      Last Name
                    </label>
                    <input
                      id="contactLastName"
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Last name"
                      className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contactEmail"
                    className="block text-[13px] font-medium text-neutral-900"
                  >
                    Email
                  </label>
                  <input
                    id="contactEmail"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contactPhone"
                    className="block text-[13px] font-medium text-neutral-900"
                  >
                    Phone Number (with country code)
                  </label>
                  <input
                    id="contactPhone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+61 4XX XXX XXX"
                    className="mt-2 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contactMessage"
                    className="block text-[13px] font-medium text-neutral-900"
                  >
                    Your Message
                  </label>
                  <textarea
                    id="contactMessage"
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Provide any details regarding your query...."
                    className="mt-2 w-full resize-none rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] text-neutral-800 placeholder:text-neutral-400 focus:border-brand-dark focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-md bg-brand-dark py-3 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover"
                >
                  Send Message
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
