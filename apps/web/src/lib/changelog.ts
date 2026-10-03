import fs from 'fs';
import matter from 'gray-matter';
import path from 'path';

// Bentuk entri changelog (mengikuti template Plasma; tanggal disimpan ISO agar mudah diurutkan).
export type ChangelogEntry = {
  id: string;
  /** Tanggal ISO (YYYY-MM-DD). */
  date: string;
  /** Tanggal tampil, mis. "28 Sep 2026". */
  displayDate: string;
  title: string;
  content: string;
};

const CHANGELOG_DIR = path.join(process.cwd(), '/content/changelog');

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/**
 * Semua entri changelog, terbaru lebih dulu.
 */
export async function getChangelogEntries(): Promise<ChangelogEntry[]> {
  if (!fs.existsSync(CHANGELOG_DIR)) {
    return [];
  }

  const files = fs
    .readdirSync(CHANGELOG_DIR)
    .filter((file) => file.endsWith('.mdx'));

  const entries: ChangelogEntry[] = files
    .map((file) => {
      const fileContent = fs.readFileSync(path.join(CHANGELOG_DIR, file), 'utf8');
      const { data: frontmatter, content } = matter(fileContent);

      if (!frontmatter.title || !frontmatter.date || !frontmatter.id) {
        console.warn(
          `Melewati entri changelog ${file}: frontmatter title/date/id belum lengkap`,
        );
        return null;
      }

      const date = new Date(frontmatter.date);
      if (Number.isNaN(date.getTime())) {
        console.warn(`Melewati entri changelog ${file}: tanggal tidak valid`);
        return null;
      }

      return {
        id: String(frontmatter.id),
        date: date.toISOString().slice(0, 10),
        displayDate: dateFormat.format(date),
        title: String(frontmatter.title),
        content: content.trim(),
      };
    })
    .filter(Boolean) as ChangelogEntry[];

  return entries.sort((a, b) => b.date.localeCompare(a.date));
}
