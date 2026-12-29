import Link from "next/link";
import type {
  AdminPost,
  ContentMetrics,
  DraftItem,
} from "@/data/admin";
import Icon, { type IconName } from "./icons";
import {
  Avatar,
  Card,
  DraftStatusPill,
  Pill,
  ViewHeader,
  cn,
} from "./AdminUi";

interface ContentViewProps {
  published: AdminPost[];
  drafts: DraftItem[];
  metrics: ContentMetrics;
}

export default function ContentView({
  published,
  drafts,
  metrics,
}: ContentViewProps) {
  const contentMetrics: {
    label: string;
    value: string;
    note: string;
    icon: IconName;
    tone: string;
  }[] = [
    {
      label: "Published stories",
      value: String(metrics.publishedCount),
      note: "Live on the public site",
      icon: "content",
      tone: "bg-[#eff8f6] text-brand-dark",
    },
    {
      label: "In pipeline",
      value: String(metrics.pipelineCount),
      note: "Unpublished blog posts",
      icon: "note",
      tone: "bg-[#fffaeb] text-[#b54708]",
    },
    {
      label: "Published words",
      value: metrics.publishedWords.toLocaleString("en-AU"),
      note: "Across live stories",
      icon: "note",
      tone: "bg-[#eef2f6] text-[#344054]",
    },
    {
      label: "Avg. read time",
      value: metrics.avgReadTime,
      note: "Estimated at 200 wpm",
      icon: "clock",
      tone: "bg-[#eef2f6] text-[#344054]",
    },
  ];

  const scheduled = drafts.find((draft) => draft.status === "Scheduled");

  return (
    <div className="space-y-5 lg:space-y-4 xl:space-y-5">
      <ViewHeader
        eyebrow="Stories & resources"
        title="Content"
        description="Keep an eye on published stories, plan upcoming articles and make sure the public blog stays useful and current."
        aside={
          <Link
            href="/blog"
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-1.5 rounded-[7px] border border-admin-border-strong bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-admin-secondary shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors hover:bg-admin-subtle lg:gap-1 lg:px-2 lg:py-1 lg:text-[10.5px] xl:gap-1.5 xl:px-2.5 xl:py-1.5 xl:text-[11.5px]"
          >
            Open public blog
            <Icon
              name="external"
              className="h-3.5 w-3.5 text-admin-muted lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
            />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:gap-2.5 xl:grid-cols-4 xl:gap-3">
        {contentMetrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-[10px] border border-admin-border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:rounded-[9px] lg:p-3.5 xl:rounded-[10px] xl:p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-medium text-admin-muted lg:text-[10px] xl:text-[11px]">
                {metric.label}
              </p>
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] lg:h-6 lg:w-6 xl:h-7 xl:w-7",
                  metric.tone,
                )}
              >
                <Icon
                  name={metric.icon}
                  className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                />
              </span>
            </div>
            <p className="mt-2.5 text-[24px] leading-none font-semibold tracking-[-0.02em] text-admin-ink tabular-nums lg:mt-2 lg:text-[21px] xl:mt-2.5 xl:text-[24px]">
              {metric.value}
            </p>
            <p className="mt-2 text-[11px] text-admin-muted lg:mt-1.5 lg:text-[10px] xl:mt-2 xl:text-[11px]">
              {metric.note}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:gap-3 xl:grid-cols-12 xl:gap-4">
        <Card className="p-4 sm:p-5 lg:p-3.5 xl:col-span-8 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Published stories
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Articles currently visible on the Sydney Care blog
              </p>
            </div>
            <span className="inline-flex items-center rounded-[5px] bg-admin-elevated px-1.5 py-0.5 text-[10.5px] font-medium text-admin-secondary lg:text-[9.5px] xl:text-[10.5px]">
              {published.length} live
            </span>
          </div>

          {published.length > 0 ? (
            <div className="mt-4 space-y-2.5 lg:mt-3 lg:space-y-2 xl:mt-4 xl:space-y-2.5">
              {published.map((post) => (
                <article
                  key={post.slug}
                  className="flex flex-col gap-3 rounded-[8px] border border-admin-border bg-white p-3 transition-colors hover:border-admin-border-strong sm:flex-row sm:items-center lg:gap-2.5 lg:rounded-[7px] lg:p-2.5 xl:gap-3 xl:rounded-[8px] xl:p-3"
                >
                  <img
                    src={post.image}
                    alt=""
                    width={224}
                    height={152}
                    className="h-[128px] w-full shrink-0 rounded-[6px] object-cover sm:h-[68px] sm:w-[100px] lg:h-[56px] lg:w-[84px] xl:h-[68px] xl:w-[100px]"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 lg:gap-1.5 xl:gap-2">
                      <Pill tone="teal" dot={false}>
                        {post.category}
                      </Pill>
                      <span className="text-[10.5px] text-admin-muted lg:text-[9.5px] xl:text-[10.5px]">
                        {post.articleDate}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[13px] leading-snug font-semibold text-admin-ink lg:mt-1 lg:text-[12px] xl:mt-1.5 xl:text-[13px]">
                      {post.title}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-[11.5px] text-admin-muted lg:text-[10.5px] xl:text-[11.5px]">
                      {post.subtitle}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <img
                        src={post.author.avatar}
                        alt=""
                        width={20}
                        height={20}
                        className="h-5 w-5 rounded-full object-cover lg:h-4 lg:w-4 xl:h-5 xl:w-5"
                      />
                      <span className="text-[10.5px] font-medium text-admin-secondary lg:text-[9.5px] xl:text-[10.5px]">
                        {post.author.name}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end lg:gap-2 xl:gap-3">
                    <Pill tone="sage">Published</Pill>
                    <Link
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`View article: ${post.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-admin-border-strong bg-white text-admin-secondary transition-colors hover:border-brand-dark hover:bg-admin-subtle hover:text-brand-dark lg:h-7 lg:w-7 xl:h-8 xl:w-8"
                    >
                      <Icon
                        name="arrowUpRight"
                        className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
                      />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle px-4 py-8 text-center text-[12px] text-admin-muted">
              No published stories yet.
            </p>
          )}
        </Card>

        <Card className="flex flex-col p-4 sm:p-5 lg:p-3.5 xl:col-span-4 xl:p-4">
          <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
            <div>
              <h2 className="text-[15px] leading-tight font-semibold text-admin-ink lg:text-[13.5px] xl:text-[15px]">
                Editorial pipeline
              </h2>
              <p className="mt-1 text-[12px] text-admin-muted lg:text-[10.5px] xl:mt-1 xl:text-[12px]">
                Drafts being prepared for the blog
              </p>
            </div>
            <span className="inline-flex min-w-[22px] shrink-0 items-center justify-center rounded-[5px] bg-[#fffaeb] px-1.5 py-0.5 text-[11px] font-semibold text-[#b54708] ring-1 ring-[#fedf89] ring-inset lg:min-w-[19px] lg:px-1 lg:text-[10px] xl:min-w-[22px] xl:px-1.5 xl:text-[11px]">
              {drafts.length}
            </span>
          </div>

          {drafts.length > 0 ? (
            <ul className="mt-3 flex-1 divide-y divide-admin-divider lg:mt-2.5 xl:mt-3">
              {drafts.map((draft) => (
                <li
                  key={draft.id}
                  className="py-3.5 first:pt-1.5 lg:py-3 lg:first:pt-1 xl:py-3.5 xl:first:pt-1.5"
                >
                  <div className="flex items-start justify-between gap-3 lg:gap-2 xl:gap-3">
                    <p className="text-[12.5px] leading-snug font-medium text-admin-ink lg:text-[11.5px] xl:text-[12.5px]">
                      {draft.title}
                    </p>
                    <DraftStatusPill status={draft.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 lg:mt-1.5 lg:gap-2 xl:mt-2 xl:gap-3">
                    <p className="text-[11px] text-admin-muted lg:text-[10px] xl:text-[11px]">
                      {draft.category}
                      {draft.due ? ` · Due ${draft.due}` : ""}
                    </p>
                    <span title={draft.owner} className="shrink-0">
                      <Avatar name={draft.owner} size="sm" />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-[8px] border border-dashed border-admin-border-strong bg-admin-subtle px-4 py-8 text-center text-[12px] text-admin-muted">
              No drafts in the pipeline.
            </p>
          )}

          {scheduled && (
            <div className="mt-2 flex items-start gap-2.5 rounded-[8px] border border-[#fedf89] bg-[#fffaeb] p-3 lg:mt-1.5 lg:gap-2 lg:rounded-[7px] lg:p-2.5 xl:mt-2 xl:gap-2.5 xl:rounded-[8px] xl:p-3">
              <Icon
                name="spark"
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b54708] lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5"
              />
              <p className="text-[11px] leading-relaxed text-[#93370d] lg:text-[10px] xl:text-[11px]">
                {scheduled.due ? (
                  <>
                    Next story goes live on{" "}
                    <span className="font-semibold text-[#7a2e0e]">
                      {scheduled.due}
                    </span>
                    : {"“"}
                    {scheduled.title}
                    {"”"}.
                  </>
                ) : (
                  <>
                    Scheduled story: {"“"}
                    {scheduled.title}
                    {"”"}.
                  </>
                )}
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
