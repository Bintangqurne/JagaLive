import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/marketing/cyber";
import { Mdx } from "@/components/mdx";
import { getDoc, getDocs } from "@/lib/content";

export async function generateStaticParams() {
  return (await getDocs()).map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({ params }: PageProps<"/docs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const doc = await getDoc(slug);
  return doc ? { title: doc.title, description: doc.description } : {};
}

export default async function DocPage({ params }: PageProps<"/docs/[slug]">) {
  const { slug } = await params;
  const doc = await getDoc(slug);
  if (!doc) notFound();

  return (
    <article>
      <PageHeader tag="Panduan" title={doc.title} description={doc.description} className="mb-8" />
      <Mdx source={doc.body} />
    </article>
  );
}
