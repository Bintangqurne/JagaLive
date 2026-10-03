import type { Metadata } from "next";
import { notFound } from "next/navigation";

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
      <h1 className="text-4xl font-semibold tracking-tight">{doc.title}</h1>
      <p className="text-muted-foreground mt-3 mb-8">{doc.description}</p>
      <Mdx source={doc.body} />
    </article>
  );
}
