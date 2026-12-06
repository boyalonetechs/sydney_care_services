"use client";

import React from "react";
import Navbar from "@/components/Navbar";
import CareHeartIcon from "@/components/CareHeartIcon";

const CLIENT_AVATARS = [
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop&crop=face",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=face",
  "https://images.unsplash.com/photo-1554151228-14d9def656e4?w=100&h=100&fit=crop&crop=face",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop&crop=face",
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=face",
];

export default function HeroPage() {
  return (
    <div className="min-h-screen flex flex-col bg-brand-cream">
      <Navbar active="home" />

      <main className="flex-1 flex items-center py-12 md:py-16 lg:py-20">
        <div className="max-w-[1240px] mx-auto px-6 md:px-12 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            <div className="lg:col-span-6 max-w-[540px]">
              <div className="flex items-center gap-3 mb-5">
                <span className="w-7 h-[1.5px] bg-brand-gold inline-block" />
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-brand-text">
                  Care that feels personal
                </span>
              </div>

              <h1 className="text-[44px] sm:text-[54px] lg:text-[62px] font-semibold text-brand-dark leading-[1.08] tracking-[-0.02em] mb-6">
                Support that
                <br />
                makes life
                <br />
                better.
              </h1>

              <p className="text-[15.5px] sm:text-[16.5px] text-brand-text/85 leading-[1.6] mb-9 max-w-[460px]">
                We provide thoughtful, personalised support that helps people
                feel safe, connected and confident at home and in their
                community.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-11">
                <a
                  href="#services"
                  className="inline-flex items-center gap-3 bg-brand-dark hover:bg-brand-darkHover text-white text-[14px] font-medium pl-5 pr-3 py-3 rounded-lg transition-colors"
                >
                  <span>Explore our services</span>
                  <span className="w-5 h-5 rounded bg-white text-brand-dark flex items-center justify-center">
                    <CareHeartIcon className="w-3 h-3" />
                  </span>
                </a>

                <a
                  href="#enquiry"
                  className="inline-flex items-center gap-3 bg-transparent hover:bg-brand-dark/5 text-brand-dark border border-brand-dark/50 text-[14px] font-medium pl-5 pr-3 py-3 rounded-lg transition-colors"
                >
                  <span>Make An Enquiry</span>
                  <span className="w-5 h-5 rounded bg-brand-dark text-white flex items-center justify-center">
                    <CareHeartIcon className="w-3 h-3" />
                  </span>
                </a>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex -space-x-2.5">
                  {CLIENT_AVATARS.map((src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt={`Happy client ${idx + 1}`}
                      className="w-10 h-10 rounded-full object-cover border-2 border-brand-cream"
                    />
                  ))}
                </div>

                <div>
                  <div
                    className="flex items-center gap-1 text-brand-dark mb-0.5"
                    aria-label="5 out of 5 stars"
                  >
                    {[...Array(5)].map((_, i) => (
                      <svg
                        key={i}
                        className="w-3.5 h-3.5 fill-current"
                        viewBox="0 0 20 20"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                  <p className="text-[14.5px] font-semibold text-brand-text">
                    20+Happy Clients
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 relative flex justify-center lg:justify-end">
              <div className="relative w-full max-w-[530px]">
                <div className="overflow-hidden rounded-[28px] aspect-[4/4.3] bg-stone-200 shadow-sm">
                  <img
                    src="https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=1000&q=85"
                    alt="Carer walking alongside a senior woman indoors"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <div className="sm:absolute sm:-left-20 sm:bottom-9 mt-4 sm:mt-0 bg-white rounded-2xl py-4 px-5 shadow-[0_14px_34px_rgba(30,82,69,0.08)] border border-black/[0.03] flex items-center gap-4 max-w-[340px]">
                  <div className="w-12 h-12 rounded-full bg-brand-sage flex items-center justify-center text-white shrink-0">
                    <CareHeartIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-semibold text-brand-text leading-snug">
                      Support built around you
                    </h2>
                    <p className="text-[12.5px] text-brand-muted mt-0.5">
                      Your goals. Your choices. Your pace.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
