import type { Metadata } from "next";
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

export default async function BlogArticlePage({
  params,
}: BlogArticlePageProps) {
  const { slug } = await params;
  const article = getBlogPostBySlug(slug);

  if (!article) {
    notFound();
  }

  return (
    <>
      <Navbar active="blog" />
      <main>
        <BlogArticle article={article} />
        <RelatedStoriesSection />
      </main>
      <AppointmentSection />
    </>
  );
}
