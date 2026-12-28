"use client";

import { FormEvent, useState } from "react";

interface PolicyDocument {
  title: string;
  type: "POLICY" | "INFORMATION SHEET";
}

const DOCUMENTS: PolicyDocument[] = [
  { title: "Privacy Policy", type: "POLICY" },
  { title: "Terms and Conditions", type: "INFORMATION SHEET" },
  { title: "Client Rights Charter", type: "POLICY" },
  { title: "Complaints Management Policy", type: "INFORMATION SHEET" },
  { title: "Feedback Policy", type: "POLICY" },
  { title: "Service Agreement Information", type: "INFORMATION SHEET" },
  { title: "Cancellation Policy", type: "POLICY" },
  { title: "Accessibility Statement", type: "INFORMATION SHEET" },
];

export default function DocumentsSection() {
  const [query, setQuery] = useState("");

  const normalizedQuery = query.trim().toLowerCase();
  const filteredDocuments = DOCUMENTS.filter((document) =>
    `${document.title} ${document.type}`
      .toLowerCase()
      .includes(normalizedQuery),
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <section className="w-full bg-white pt-12 pb-16 sm:pt-16 md:pb-20 lg:pt-[100px] lg:pb-[100px]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-[22px] leading-[1.3] font-normal text-black sm:text-[24px] lg:text-[28px] lg:leading-9">
            Clear information supports informed choices.
          </h2>

          <form
            role="search"
            onSubmit={handleSubmit}
            className="flex h-[62px] w-full items-center justify-between gap-3 rounded-[10px] border border-[#0000006b] bg-white py-[5px] pr-[5px] pl-[10px] lg:w-[402px] lg:shrink-0"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <img
                src="/policies/icon-search.svg"
                alt=""
                width={28}
                height={28}
                className="h-7 w-7 shrink-0"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search documents"
                aria-label="Search documents"
                className="w-full min-w-0 bg-transparent text-[17px] leading-7 font-normal text-brand-dark placeholder:text-brand-dark/70 focus:outline-none sm:text-[20px] lg:text-[22px]"
              />
            </div>

            <button
              type="submit"
              className="flex h-[50px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-brand-dark px-[10px] text-[16px] leading-5 font-medium tracking-[0.1px] text-[#f5f2e9] transition-colors hover:bg-brand-darkHover sm:text-[18px] lg:min-w-[82px]"
            >
              Search
            </button>
          </form>
        </div>

        {filteredDocuments.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-6 lg:mt-[66px] lg:grid-cols-2 lg:gap-x-5 lg:gap-y-[30px]">
            {filteredDocuments.map((document) => (
              <article
                key={document.title}
                className="flex min-h-[152px] items-center justify-between gap-4 rounded-[20px] border-2 border-[#0000006b] bg-brand-cream p-5 sm:p-[30px]"
              >
                <div className="flex min-w-0 items-center gap-4 lg:gap-[21px]">
                  <div className="flex h-[72px] w-[58px] shrink-0 items-center justify-center rounded-[10px] bg-[#a8c3ae] lg:h-[88px] lg:w-[70px]">
                    <img
                      src="/policies/icon-file-document.svg"
                      alt=""
                      width={40}
                      height={40}
                      className="h-10 w-10"
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="text-[13px] leading-5 font-normal tracking-[0.5px] text-brand-dark sm:text-[14px] lg:text-[16px] lg:leading-6">
                      {document.type} · PDF PLACEHOLDER
                    </p>

                    <div className="mt-[5px] flex flex-col gap-[10px]">
                      <h3 className="text-[19px] leading-[1.3] font-normal text-black sm:text-[21px] lg:text-[24px] lg:leading-8">
                        {document.title}
                      </h3>
                      <p className="text-[11px] leading-4 font-normal tracking-[0.4px] text-brand-dark/70 sm:text-[12px]">
                        Version and publication date to be confirmed.
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`Download ${document.title}`}
                  title="Document coming soon"
                  className="shrink-0 cursor-pointer rounded-md transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-dark"
                >
                  <img
                    src="/policies/icon-download.svg"
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10"
                  />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-10 rounded-[20px] border-2 border-[#0000006b]/40 bg-brand-cream p-8 text-center text-[17px] leading-7 text-black/70 lg:mt-[66px]">
            No documents match &ldquo;{query}&rdquo;.
          </p>
        )}
      </div>
    </section>
  );
}
