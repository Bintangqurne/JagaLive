import { TLD_PATTERN } from "./normalize";

const LINK_RE = new RegExp(String.raw`(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:${TLD_PATTERN})\b(?::\d+)?(?:\/[^\s]*)?`, "g");

/** Ambil domain (tanpa skema, www, port, path) dari teks yang sudah dinormalisasi. */
export function extractDomains(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(LINK_RE)) {
    const host = match[0]
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]!
      .replace(/:\d+$/, "");
    if (host) found.add(host);
  }
  return [...found];
}

/** True bila `domain` sama dengan `pattern` atau subdomainnya. */
export function domainMatches(domain: string, pattern: string): boolean {
  return domain === pattern || domain.endsWith(`.${pattern}`);
}
