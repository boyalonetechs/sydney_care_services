import Link from "next/link";

interface TeamMember {
  name: string;
  role: string;
  image: string;
  bgClass: string;
}

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: "Stephen Onyekwere",
    role: "Director",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-neutral-200",
  },
  {
    name: "Izuchi Aguwa",
    role: "Operation Manager",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-neutral-700",
  },
  {
    name: "Babra Mutanda",
    role: "Clinical Manager",
    image:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-stone-200",
  },
  {
    name: "Amarachi Mirian Aguwa",
    role: "Clinical Coordinator",
    image:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=700&q=85",
    bgClass: "bg-slate-600",
  },
];

export default function TeamSection() {
  return (
    <section className="w-full bg-white py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-12 flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Our team
              </span>
            </div>

            <h2 className="max-w-[460px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[40px]">
              The Caring Hands Behind Our Services.
            </h2>
          </div>

          <div className="max-w-[440px]">
            <p className="mb-5 text-[15px] leading-[1.6] text-neutral-600">
              Each staff member from our nurses and caregivers to our activity
              coordinators and chefs is dedicated to making every.
            </p>

            <Link
              href="/team"
              className="inline-flex items-center gap-3 rounded-lg bg-brand-dark py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover"
            >
              <span>Meet Our Team</span>
              <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-brand-dark">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3 w-3"
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM_MEMBERS.map((member) => (
            <div key={member.name} className="group">
              <div
                className={`mb-4 overflow-hidden rounded-[20px] ${member.bgClass}`}
              >
                <img
                  src={member.image}
                  alt={member.name}
                  className="aspect-[3/4.2] w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>

              <h3 className="text-[20px] leading-snug font-normal tracking-[-0.01em] text-neutral-950">
                {member.name}
              </h3>

              <p className="mt-1 text-[13px] font-medium text-neutral-600">
                {member.role}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
