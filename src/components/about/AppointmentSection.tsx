"use client";

import { FormEvent, useState } from "react";

const SERVICE_OPTIONS = [
  "Personal Care Assistance",
  "Domestic Assistance",
  "Community Participation",
  "Social Support",
  "Respite Care",
  "Meal Preparation",
];

export default function AppointmentSection() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState("");
  const [email, setEmail] = useState("");

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!firstName.trim() || !email.trim()) return;
    setFirstName("");
    setLastName("");
    setPhone("");
    setService("");
    setEmail("");
  };

  return (
    <section className="relative flex min-h-[560px] w-full items-center overflow-hidden bg-neutral-900 py-16 md:min-h-[640px] md:py-20">
      <img
        src="https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=1600&q=85"
        alt="Older man seated outdoors on a park bench in calm natural light"
        className="absolute inset-0 h-full w-full object-cover object-left"
      />

      <div className="absolute inset-0 bg-black/35" />

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-6 md:px-12">
        <div className="flex justify-center lg:justify-end">
          <div className="w-full max-w-[540px] rounded-[28px] bg-[#B4CCB9] px-7 py-10 shadow-xl sm:px-12 sm:py-12">
            <div className="mb-8 text-center">
              <h2 className="text-[28px] leading-[1.2] font-normal tracking-[-0.015em] text-brand-dark sm:text-[32px]">
                Ready to Learn More?
              </h2>
              <p className="mx-auto mt-2.5 max-w-[400px] text-[13.5px] leading-[1.55] text-neutral-700">
                Submit the form below and let us help you or your loved one take
                the next step toward
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
                <div>
                  <label
                    htmlFor="firstName"
                    className="block text-[14.5px] font-medium text-brand-dark"
                  >
                    First Name
                  </label>
                  <input
                    id="firstName"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Nwoko"
                    className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="lastName"
                    className="block text-[14.5px] font-medium text-brand-dark"
                  >
                    Last Name
                  </label>
                  <input
                    id="lastName"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Elvis"
                    className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
                <div>
                  <label
                    htmlFor="phone"
                    className="block text-[14.5px] font-medium text-brand-dark"
                  >
                    Phone
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="67789"
                    className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="service"
                    className="block text-[14.5px] font-medium text-brand-dark"
                  >
                    Choose service
                  </label>
                  <div className="relative mt-2">
                    <select
                      id="service"
                      required
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      className="w-full appearance-none border-b border-neutral-600/70 bg-transparent pb-2 pr-7 text-[14px] text-neutral-700 focus:border-brand-dark focus:outline-none"
                    >
                      <option value="" disabled>
                        Choose Service
                      </option>
                      {SERVICE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="pointer-events-none absolute right-1 bottom-2.5 h-4 w-4 text-neutral-700"
                    >
                      <path d="M5 8l5 5 5-5" />
                    </svg>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-[14.5px] font-medium text-brand-dark"
                >
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nwokoel953@gmail.com"
                  className="mt-2 w-full border-b border-neutral-600/70 bg-transparent pb-2 text-[14px] text-neutral-800 placeholder:text-neutral-600/80 focus:border-brand-dark focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-md bg-brand-dark py-3.5 text-[14px] font-medium text-white transition-colors hover:bg-brand-darkHover"
                >
                  Book An Appointment
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
