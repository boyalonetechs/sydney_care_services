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
    <div className="space-y-6">
      <ViewHeader
        eyebrow="Stories & resources"
        title="Content"
        description="Keep an eye on published stories, plan upcoming articles and make sure the public blog stays useful and current."
        aside={
          <Link
            href="/blog"
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-[#e3dccd] bg-white px-4 py-2 text-[12px] font-semibold text-brand-dark transition-colors hover:bg-[#faf7f1]"
          >
            Open public blog
            <Icon name="external" className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {CONTENT_METRICS.map((metric) => (
          <div
            key={metric.label}
            className="rounded-[20px] border border-[#e7e0d1] bg-white p-4 sm:p-5"
          >
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-brand-muted uppercase">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-brand-gold"
              />
              {metric.label}
            </p>
            <p className="mt-3 font-serif text-[28px] leading-none font-semibold text-brand-dark tabular-nums sm:text-[32px]">
              {metric.value}
            </p>
            <p className="mt-2 text-[11px] text-brand-muted">{metric.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark">
                Published stories
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted">
                Articles currently visible on the Sydney Care blog
              </p>
            </div>
            <span className="rounded-full bg-[#f6f2e9] px-2.5 py-1 text-[10.5px] font-semibold text-brand-dark/70">
              {BLOG_POSTS.length} live
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {BLOG_POSTS.map((post) => (
              <article
                key={post.slug}
                className="group flex flex-col gap-4 rounded-[18px] border border-[#f0ebe0] bg-[#fdfcf9] p-3.5 transition-colors hover:border-brand-sage sm:flex-row sm:items-center"
              >
                <img
                  src={post.image}
                  alt=""
                  width={224}
                  height={152}
                  className="h-[132px] w-full shrink-0 rounded-[13px] object-cover sm:h-[76px] sm:w-[112px]"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone="sage" dot={false}>
                      {post.category}
                    </Pill>
                    <span className="text-[11px] text-brand-muted">
                      {post.articleDate}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-[18px] leading-snug font-semibold text-brand-dark">
                    {post.title}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-[11.5px] text-brand-text/60">
                    {post.subtitle}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <img
                      src={post.author.avatar}
                      alt=""
                      width={22}
                      height={22}
                      className="h-[22px] w-[22px] rounded-full object-cover"
                    />
                    <span className="text-[11px] font-medium text-brand-text/70">
                      {post.author.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <Pill tone="teal">Published</Pill>
                  <Link
                    href={`/blog/${post.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`View article: ${post.title}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e3dccd] bg-white text-brand-dark transition-colors hover:border-brand-dark hover:bg-[#f6f2e9]"
                  >
                    <Icon name="arrowUpRight" className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col p-5 sm:p-6 xl:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-[21px] leading-tight font-semibold text-brand-dark">
                Editorial pipeline
              </h2>
              <p className="mt-1 text-[12px] text-brand-muted">
                Drafts being prepared for the blog
              </p>
            </div>
            <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-[#f5edd8] px-2 py-1 text-[11px] font-semibold text-[#786224]">
              {DRAFTS.length}
            </span>
          </div>

          <ul className="mt-4 flex-1 divide-y divide-[#f0ebe0]">
            {DRAFTS.map((draft) => (
              <li key={draft.title} className="py-4 first:pt-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] leading-snug font-semibold text-brand-text">
                    {draft.title}
                  </p>
                  <DraftStatusPill status={draft.status} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[11px] text-brand-muted">
                    {draft.category} · Due {draft.due}
                  </p>
                  <span title={draft.owner} className="shrink-0">
                    <Avatar
                      name={draft.owner}
                      size="sm"
                      className="h-6 w-6 text-[9px]"
                    />
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {scheduled && (
            <div
              className={cn(
                "mt-2 flex items-start gap-2.5 rounded-[14px] border border-[#efe6cf] bg-[#fbf7ec] p-3.5",
              )}
            >
              <Icon
                name="spark"
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold"
              />
              <p className="text-[11.5px] leading-relaxed text-brand-text/70">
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
