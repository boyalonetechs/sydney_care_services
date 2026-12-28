import Link from "next/link";
import { BLOG_POSTS } from "@/data/blog";

export default function RelatedStoriesSection() {
  return (
    <section className="w-full bg-white pt-16 pb-16 md:pt-20 md:pb-20 lg:pt-[100px] lg:pb-[65px]">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="mb-10 flex flex-col gap-6 sm:mb-12 lg:mb-[116px] lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="mb-[30px] flex items-center gap-3">
              <span className="h-[1.5px] w-[35px] bg-brand-gold" />
              <span className="text-[13px] leading-5 font-medium tracking-[0.1px] text-brand-dark uppercase sm:text-[16px] lg:text-[18px]">
                More Stories
              </span>
            </div>

            <h2 className="text-[30px] leading-[1.1] font-normal text-brand-dark sm:text-[34px] lg:text-[40px] lg:leading-[44px]">
              Related Stories
            </h2>
          </div>

          <p className="max-w-[530px] text-[17px] leading-[1.6] font-normal text-black/70 sm:text-[19px] lg:pt-1 lg:text-[22px] lg:leading-7">
            Explore articles on senior wellness, caregiving tips, memory care
            advice.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {BLOG_POSTS.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-[20px] bg-brand-cream transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(30,82,69,0.06)]"
            >
              <div className="overflow-hidden bg-stone-200">
                <img
                  src={post.image}
                  alt={post.alt}
                  width={420}
                  height={330}
                  loading="lazy"
                  className="aspect-[420/330] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>

              <div className="flex flex-1 flex-col gap-5 px-6 pt-[30px] pb-8">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-[11px] text-[16px] leading-5 font-medium tracking-[0.1px] text-black lg:text-[18px]">
                    <img
                      src="/blog/icon-calendar.svg"
                      alt=""
                      width={22}
                      height={22}
                      className="shrink-0"
                    />
                    <span>{post.date}</span>
                  </div>

                  <p className="text-[14px] leading-5 font-medium tracking-[0.1px] text-black/70">
                    {post.category}
                  </p>
                </div>

                <h3 className="text-[20px] leading-7 font-semibold text-brand-dark transition-colors group-hover:text-brand-darkHover sm:text-[22px]">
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
