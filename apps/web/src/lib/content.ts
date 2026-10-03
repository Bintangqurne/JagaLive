import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";

const CONTENT_ROOT = path.join(process.cwd(), "content");

const docSchema = z.object({
  title: z.string(),
  description: z.string(),
  order: z.number().default(99),
});

export interface Doc {
  slug: string;
  title: string;
  description: string;
  order: number;
  body: string;
}

async function readDir(dir: "docs") {
  const folder = path.join(CONTENT_ROOT, dir);
  const files = (await fs.readdir(folder)).filter((f) => f.endsWith(".mdx"));
  return Promise.all(
    files.map(async (file) => {
      const raw = await fs.readFile(path.join(folder, file), "utf8");
      const { data, content } = matter(raw);
      return { slug: file.replace(/\.mdx$/, ""), data, content };
    }),
  );
}

export async function getDocs(): Promise<Doc[]> {
  const entries = await readDir("docs");
  return entries
    .map(({ slug, data, content }) => ({ slug, ...docSchema.parse(data), body: content }))
    .sort((a, b) => a.order - b.order);
}

export async function getDoc(slug: string): Promise<Doc | undefined> {
  return (await getDocs()).find((d) => d.slug === slug);
}
