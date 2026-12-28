import Link from "next/link";
import { DRAFTS } from "@/data/admin";
import { BLOG_POSTS } from "@/data/blog";
import Icon from "./icons";
import {
  Avatar,
  Card,
  DraftStatusPill,
  Pill,
  ViewHeader,
  cn,
} from "./AdminUi";

const CONTENT_METRICS = [
  {
    label: "Published stories",
    value: String(BLOG_POSTS.length),
    note: "Live on the public site",
  },
  {
    label: "In pipeline",
    value: String(DRAFTS.length),
    note: "Drafts and scheduled",
  },
  {
    label: "Monthly readers",
    value: "4.2k",
    note: "+18% vs last month",
  },
  {
    label: "Avg. read time",
    value: "3m 18s",
    note: "Across all articles",
  },
];

export default function ContentView() {
  const scheduled = DRAFTS.find((draft) => draft.status === "Scheduled");

  return (
    <div className="space-y-6 lg:space-y-5 xl:space-y-6">
      <ViewHeader
        eyebrow="Stories & resources"
        title="Content"
        description="Keep an eye on published stories, plan upcoming articles and make sure the public blog stays useful and current."
        aside={
          <Link
            href="/blog"
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-[#faf7f1] lg:gap-1.5 lg:px-3 lg:py-1.5 lg:text-[10.5px] xl:gap-2 xl:px-4 xl:py-2 xl:text-[12px]"
          >
            Open public blog
            <Icon
              name="external"
              className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:gap-2.5 xl:grid-cols-4 xl:gap-3">
        {CONTENT_METRICS.map((metric) => (
          <div
            key={metric.label}
            className="rounded-[20px] border border-[#e7e0d1] bg-white p-4 sm:p-5 lg:rounded-[16px] lg:p-3.5 xl:rounded-[20px] xl:p-5"
          >
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase lg:gap-1.5 lg:text-[9px] lg:tracking-[0.1em] xl:gap-2 xl:text-[10px] xl:tracking-[0.14em]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-brand-gold lg:h-1 lg:w-1 xl:h-1.5 xl:w-1.5"
              />
              {metric.label}
            </p>
            <p className="mt-3 font-serif text-[28px] leading-none font-semibold text-brand-dark tabular-nums sm:text-[32px] lg:mt-2.5 lg:text-[24px] xl:mt-3 xl:text-[32px]">
              {metric.value}
            </p>
            <p className="mt-2 text-[11px] text-brand-muted lg:mt-1.5 lg:text-[10px] xl:mt-2 xl:text-[11px]">
              {metric.note}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="p-5 sm:p-6 lg:p-4 xl:col-span-8 xl:p-6">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Published stories
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Articles currently visible on the Sydney Care blog
              </p>
            </div>
            <span className="rounded-full bg-[#f6f2e9] px-2.5 py-1 text-[10.5px] font-semibold text-brand-dark/70 lg:px-2 lg:py-0.5 lg:text-[9.5px] xl:px-2.5 xl:py-1 xl:text-[10.5px]">
              {BLOG_POSTS.length} live
            </span>
          </div>

          <div className="mt-5 space-y-3 lg:mt-4 lg:space-y-2.5 xl:mt-5 xl:space-y-3">
            {BLOG_POSTS.map((post) => (
              <article
                key={post.slug}
                className="group flex flex-col gap-4 rounded-[18px] border border-[#f0ebe0] bg-[#fdfcf9] p-3.5 transition-colors hover:border-brand-sage sm:flex-row sm:items-center lg:gap-3 lg:rounded-[14px] lg:p-3 xl:gap-4 xl:rounded-[18px] xl:p-3.5"
              >
                <img
                  src={post.image}
                  alt=""
                  width={224}
                  height={152}
                  className="h-[132px] w-full shrink-0 rounded-[13px] object-cover sm:h-[76px] sm:w-[112px] lg:h-[64px] lg:w-[96px] lg:rounded-[10px] xl:h-[76px] xl:w-[112px] xl:rounded-[13px]"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 lg:gap-1.5 xl:gap-2">
                    <Pill tone="sage" dot={false}>
                      {post.category}
                    </Pill>
                    <span className="text-[11px] text-brand-muted lg:text-[10px] xl:text-[11px]">
                      {post.articleDate}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-[18px] leading-snug font-semibold text-brand-dark lg:mt-1.5 lg:text-[15.5px] xl:mt-2 xl:text-[18px]">
                    {post.title}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-[11.5px] text-brand-text/60 lg:text-[10.5px] xl:text-[11.5px]">
                    {post.subtitle}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2 lg:mt-2 lg:gap-1.5 xl:mt-2.5 xl:gap-2">
                    <img
                      src={post.author.avatar}
                      alt=""
                      width={22}
                      height={22}
                      className="h-[22px] w-[22px] rounded-full object-cover lg:h-5 lg:w-5 xl:h-[22px] xl:w-[22px]"
                    />
                    <span className="text-[11px] font-medium text-brand-text/70 lg:text-[10px] xl:text-[11px]">
                      {post.author.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end lg:gap-2 xl:gap-3">
                  <Pill tone="teal">Published</Pill>
                  <Link
                    href={`/blog/${post.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`View article: ${post.title}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e3dccd] bg-white text-brand-dark transition-colors hover:border-brand-dark hover:bg-[#f6f2e9] lg:h-8 lg:w-8 xl:h-9 xl:w-9"
                  >
                    <Icon
                      name="arrowUpRight"
                      className="h-4 w-4 lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
                    />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col p-5 sm:p-6 lg:p-4 xl:col-span-4 xl:p-6">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark lg:text-[18px] xl:text-[21px]">
                Editorial pipeline
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Drafts being prepared for the blog
              </p>
            </div>
            <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-[#f5edd8] px-2 py-1 text-[11px] font-semibold text-[#786224] lg:min-w-[20px] lg:px-1.5 lg:py-0.5 lg:text-[10px] xl:min-w-[24px] xl:px-2 xl:py-1 xl:text-[11px]">
              {DRAFTS.length}
            </span>
          </div>

          <ul className="mt-4 flex-1 divide-y divide-[#f0ebe0] lg:mt-3 xl:mt-4">
            {DRAFTS.map((draft) => (
              <li
                key={draft.title}
                className="py-4 first:pt-2 lg:py-3 lg:first:pt-1.5 xl:py-4 xl:first:pt-2"
              >
                <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                  <p className="text-[13px] leading-snug font-semibold text-brand-text lg:text-[11.5px] xl:text-[13px]">
                    {draft.title}
                  </p>
                  <DraftStatusPill status={draft.status} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 lg:mt-1.5 lg:gap-2 xl:mt-2 xl:gap-3">
                  <p className="text-[11px] text-brand-muted lg:text-[10px] xl:text-[11px]">
                    {draft.category} · Due {draft.due}
                  </p>
                  <span title={draft.owner} className="shrink-0">
                    <Avatar
                      name={draft.owner}
                      size="sm"
                      className="h-6 w-6 text-[9px] lg:h-5 lg:w-5 lg:text-[8px] xl:h-6 xl:w-6 xl:text-[9px]"
                    />
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {scheduled && (
            <div
              className={cn(
                "mt-2 flex items-start gap-2.5 rounded-[14px] border border-[#efe6cf] bg-[#fbf7ec] p-3.5 lg:mt-1.5 lg:gap-2 lg:rounded-[11px] lg:p-3 xl:mt-2 xl:gap-2.5 xl:rounded-[14px] xl:p-3.5",
              )}
            >
              <Icon
                name="spark"
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold lg:h-3.5 lg:w-3.5 xl:h-4 xl:w-4"
              />
              <p className="text-[11.5px] leading-relaxed text-brand-text/70 lg:text-[10px] xl:text-[11.5px]">
                Next story goes live on{" "}
                <span className="font-semibold text-brand-dark">
                  {scheduled.due}
                </span>
                : {"“"}
                {scheduled.title}
                {"”"}.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
