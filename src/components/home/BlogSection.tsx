import Link from "next/link";

interface BlogPost {
  slug: string;
  date: string;
  category: string;
  title: string;
  image: string;
  alt: string;
}

const BLOG_POSTS: BlogPost[] = [
  {
    slug: "stay-ahead-of-health-challenges-with-proactive-monitoring",
    date: "10 Dec 2026",
    category: "Memory&Dementia",
    title: "Stay Ahead of Health Challenges with Proactive Monitoring",
    image:
      "https://images.unsplash.com/photo-1576765608866-5b51046452be?auto=format&fit=crop&w=900&q=85",
    alt: "Caregiver assisting an older man seated next to a wheelchair at home",
  },
  {
    slug: "your-guide-to-smarter-safer-long-term-care",
    date: "14 Dec 2026",
    category: "Health&Wellness",
    title: "Your Guide to Smarter, Safer Long-Term Care",
    image:
      "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?auto=format&fit=crop&w=900&q=85",
    alt: "Caregiver helping a senior woman walk indoors with support",
  },
  {
    slug: "from-data-action-chronic-care-more-effective",
    date: "20 Dec 2026",
    category: "Caregiver",
    title: "From Data Action: Chronic Care More Effective",
    image:
      "https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=900&q=85",
    alt: "Healthcare specialist talking with a client in a bright care setting",
  },
];

export default function BlogSection() {
  return (
    <section className="w-full bg-brand-cream py-20 md:py-28">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-12 flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-brand-gold" />
              <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-dark uppercase">
                Blogs
              </span>
            </div>

            <h2 className="max-w-[460px] text-[34px] leading-[1.15] font-medium tracking-[-0.02em] text-brand-dark sm:text-[42px]">
              Insights, Advice &amp; Stories That Inspire Better Care
            </h2>
          </div>

          <div className="max-w-[460px]">
            <p className="mb-5 text-[15px] leading-[1.6] text-neutral-700">
              Discover practical caregiving tips, expert insights and inspiring
              stories designed to support families, empower individuals and make
              everyday living better.
            </p>

            <Link
              href="/blog"
              className="inline-flex items-center gap-2.5 rounded-lg bg-brand-dark py-2.5 pr-2.5 pl-4 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover"
            >
              <span>All Blog Post</span>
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

        <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
          {BLOG_POSTS.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex flex-col overflow-hidden rounded-[22px] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(30,82,69,0.06)]"
            >
              <div className="overflow-hidden bg-stone-200">
                <img
                  src={post.image}
                  alt={post.alt}
                  className="aspect-[4/2.7] w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>

              <div className="flex flex-1 flex-col p-6">
                <div className="mb-3 flex items-center gap-2 text-[12px] font-medium text-neutral-800">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5 text-brand-dark"
                  >
                    <rect x="3" y="4" width="14" height="13" rx="2" />
                    <path d="M3 8h14" />
                    <path d="M7 2.5v3" />
                    <path d="M13 2.5v3" />
                  </svg>
                  <span>{post.date}</span>
                </div>

                <p className="mb-2 text-[11.5px] font-medium tracking-[0.01em] text-brand-dark">
                  {post.category}
                </p>

                <h3 className="text-[19px] leading-[1.35] font-medium tracking-[-0.01em] text-neutral-950 transition-colors group-hover:text-brand-dark">
                  {post.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
