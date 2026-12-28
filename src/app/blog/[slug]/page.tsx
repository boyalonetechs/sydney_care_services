import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import BlogArticle from "@/components/blog/BlogArticle";
import RelatedStoriesSection from "@/components/blog/RelatedStoriesSection";
import AppointmentSection from "@/components/about/AppointmentSection";
import { BLOG_POSTS, getBlogPostBySlug } from "@/data/blog";

interface BlogArticlePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: BlogArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogPostBySlug(slug);

  if (!article) {
    return {
      title: "Article Not Found | Sydney Care Services",
    };
  }

  return {
    title: `${article.title} | Sydney Care Services`,
    description: article.subtitle,
  };
}

function BlogArticlePageFallback() {
  return (
    <main aria-hidden="true">
      <section className="w-full bg-brand-cream pt-10 pb-16 sm:pt-14 md:pt-16 lg:pt-[119px] lg:pb-[83px]">
        <div className="mx-auto max-w-[1240px] px-6 md:px-12">
          <div className="flex justify-center">
            <div className="h-7 w-32 rounded-full bg-stone-200/80" />
          </div>
          <div className="mx-auto mt-[26px] flex max-w-[1041px] flex-col items-center">
            <div className="h-12 w-full max-w-[760px] rounded-xl bg-stone-200/80 sm:h-16" />
            <div className="mt-5 h-5 w-full max-w-[640px] rounded-full bg-stone-200/70" />
          </div>
          <div className="mt-[30px] flex justify-center">
            <div className="h-11 w-24 rounded-[30px] bg-stone-200/70" />
          </div>
        </div>
      </section>
    </main>
  );
}

async function BlogArticlePageContent({ params }: BlogArticlePageProps) {
  const { slug } = await params;
  const article = getBlogPostBySlug(slug);

  if (!article) {
    notFound();
  }

  return (
    <>
      <main>
        <BlogArticle article={article} />
        <RelatedStoriesSection />
      </main>
      <AppointmentSection />
    </>
  );
}

export default function BlogArticlePage({ params }: BlogArticlePageProps) {
  return (
    <>
      <Navbar active="blog" />
      <Suspense fallback={<BlogArticlePageFallback />}>
        <BlogArticlePageContent params={params} />
      </Suspense>
    </>
  );
}
