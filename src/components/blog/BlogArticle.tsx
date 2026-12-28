import Link from "next/link";
import type { BlogArticle, BlogContentBlock } from "@/data/blog";

const SOCIAL_LINKS = [
  {
    label: "Follow us on X",
    href: "https://x.com",
    icon: "/blog/icon-twitter-x.svg",
    size: 24,
  },
  {
    label: "Follow us on Facebook",
    href: "https://www.facebook.com",
    icon: "/blog/icon-facebook.svg",
    size: 24,
  },
  {
    label: "Follow us on LinkedIn",
    href: "https://www.linkedin.com",
    icon: "/blog/icon-linkedin.png",
    size: 24,
  },
];

function blockSpacing(
  block: BlogContentBlock,
  previous: BlogContentBlock | undefined,
) {
  if (!previous) return "";

  if (block.type === "paragraph" && previous.type === "heading") {
    return "mt-5 lg:mt-[34px]";
  }

  if (block.type === "paragraph") {
    return "mt-5 lg:mt-7";
  }

  if (block.type === "image") {
    return "mt-9 lg:mt-[50px]";
  }

  return "mt-8 lg:mt-[30px]";
}

export default function BlogArticle({ article }: { article: BlogArticle }) {
  return (
    <article className="w-full bg-brand-cream pt-10 pb-16 sm:pt-14 md:pt-16 lg:pt-[119px] lg:pb-[83px]">
      <div className="mx-auto max-w-[1240px] px-6 md:px-12">
        <div className="flex justify-center">
          <Link
            href="/blog"
            className="inline-flex items-center gap-[11px] text-[16px] leading-5 font-medium tracking-[0.1px] text-brand-dark transition-opacity hover:opacity-80 sm:text-[18px]"
          >
            <img
              src="/blog/icon-arrow-left-square.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0"
            />
            <span>Back To Blog</span>
          </Link>
        </div>

        <div className="mx-auto mt-[26px] max-w-[1041px] text-center">
          <h1 className="text-[36px] leading-[1.16] font-semibold text-brand-dark sm:text-[48px] md:text-[56px] lg:text-[64px] lg:leading-[72px]">
            {article.title}
          </h1>

          <p className="mx-auto mt-5 max-w-[900px] text-[17px] leading-[1.55] font-normal text-black/80 sm:text-[19px] md:text-[20px] lg:text-[22px] lg:leading-7">
            {article.subtitle}
          </p>
        </div>

        <div className="mt-[30px] flex justify-center">
          <span className="inline-flex items-center justify-center rounded-[30px] bg-white px-[15px] py-[10px] text-[14px] leading-6 font-medium tracking-[0.15px] text-black/70 sm:text-[16px]">
            {article.category}
          </span>
        </div>

        <div className="mx-auto mt-[30px] max-w-[899px] overflow-hidden rounded-[16px] bg-stone-200 sm:rounded-[20px]">
          <img
            src={article.image}
            alt={article.alt}
            width={899}
            height={570}
            className="aspect-[899/570] w-full object-cover"
          />
        </div>

        <div className="mx-auto mt-10 max-w-[899px] sm:mt-12 lg:mt-[70px]">
          {article.content.map((block, index) => {
            const spacing = blockSpacing(block, article.content[index - 1]);

            if (block.type === "heading") {
              return (
                <h2
                  key={`${block.type}-${index}`}
                  className={`${spacing} text-[26px] leading-[1.25] font-medium text-black sm:text-[28px] lg:text-[32px] lg:leading-[40px]`}
                >
                  {block.text}
                </h2>
              );
            }

            if (block.type === "paragraph") {
              return (
                <p
                  key={`${block.type}-${index}`}
                  className={`${spacing} whitespace-pre-line text-[17px] leading-[1.7] font-normal text-black/70 sm:text-[19px] md:text-[20px] lg:text-[22px] lg:leading-[28px]`}
                >
                  {block.segments.map((segment, segmentIndex) =>
                    segment.bold ? (
                      <strong
                        key={segmentIndex}
                        className="font-bold"
                      >
                        {segment.text}
                      </strong>
                    ) : (
                      <span key={segmentIndex}>{segment.text}</span>
                    ),
                  )}
                </p>
              );
            }

            return (
              <div
                key={`${block.type}-${index}`}
                className={`${spacing} overflow-hidden rounded-[16px] bg-stone-200 sm:rounded-[20px]`}
              >
                <img
                  src={block.src}
                  alt={block.alt}
                  width={899}
                  height={570}
                  loading="lazy"
                  className="aspect-[899/570] w-full object-cover"
                />
              </div>
            );
          })}

          <div className="mt-12 flex flex-col gap-6 sm:mt-14 lg:mt-[69px] lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-[26px]">
              <img
                src={article.author.avatar}
                alt={`Portrait of ${article.author.name}`}
                width={50}
                height={50}
                loading="lazy"
                className="h-[50px] w-[50px] shrink-0 rounded-[25px] object-cover"
              />
              <div className="flex flex-wrap items-center gap-x-[34px] gap-y-1 text-[15px] leading-6 font-normal tracking-[0.5px] text-black sm:text-[16px]">
                <span>{article.author.name}</span>
                <span>{article.articleDate}</span>
              </div>
            </div>

            <div className="flex items-center gap-6 sm:gap-[57px]">
              <span className="text-[15px] leading-6 font-normal tracking-[0.5px] text-black sm:text-[16px]">
                Follow
              </span>
              <div className="flex items-center gap-[15px]">
                {SOCIAL_LINKS.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.label}
                    className="flex h-10 w-10 items-center justify-center rounded-[20px] bg-white transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <img
                      src={social.icon}
                      alt=""
                      width={social.size}
                      height={social.size}
                      className="h-6 w-6"
                    />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
