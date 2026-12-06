interface TeamMemberCard {
  name: string;
  role: string;
  image: string;
  bgClass: string;
  linkedinUrl: string;
}

const DIRECTORY_MEMBERS: TeamMemberCard[] = [
  {
    name: "Stephen Onyekwere",
    role: "Director",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-neutral-200",
    linkedinUrl: "https://linkedin.com",
  },
  {
    name: "Izuchi Aguwa",
    role: "Operation Manager",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-neutral-700",
    linkedinUrl: "https://linkedin.com",
  },
  {
    name: "Babra Mutanda",
    role: "Clinical Manager",
    image:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-stone-200",
    linkedinUrl: "https://linkedin.com",
  },
  {
    name: "Amarachi Mirian",
    role: "Clinical Coordinator",
    image:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-slate-600",
    linkedinUrl: "https://linkedin.com",
  },
  {
    name: "Amarachi Benadeth",
    role: "Operations Manager",
    image:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-stone-300",
    linkedinUrl: "https://linkedin.com",
  },
  {
    name: "Orji Vivian",
    role: "Compliance Manager",
    image:
      "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-amber-950/30",
    linkedinUrl: "https://linkedin.com",
  },
];

export default function TeamDirectorySection() {
  return (
    <section className="w-full bg-brand-cream py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-14 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Our team
              </span>
            </div>

            <h2 className="max-w-[420px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px]">
              What Makes Our Team Exceptional
            </h2>
          </div>

          <p className="max-w-[460px] text-[15px] leading-[1.6] text-neutral-700 sm:text-[15.5px]">
            We provide a safe, supportive, and nurturing environment where every
            resident is treated with dignity and love.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
          {DIRECTORY_MEMBERS.map((member) => (
            <div
              key={member.name}
              className="group rounded-[22px] bg-white p-4.5 shadow-[0_8px_24px_rgba(30,82,69,0.03)]"
            >
              <div
                className={`overflow-hidden rounded-[16px] ${member.bgClass}`}
              >
                <img
                  src={member.image}
                  alt={member.name}
                  className="aspect-[4/4.2] w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>

              <div className="flex items-center justify-between px-1 pt-4 pb-1">
                <div>
                  <h3 className="text-[20px] leading-snug font-normal tracking-[-0.01em] text-neutral-950">
                    {member.name}
                  </h3>
                  <p className="mt-1 text-[13px] text-neutral-600">
                    {member.role}
                  </p>
                </div>

                <a
                  href={member.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${member.name} LinkedIn profile`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-neutral-900 text-white transition-opacity hover:opacity-85"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                    <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
                  </svg>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
