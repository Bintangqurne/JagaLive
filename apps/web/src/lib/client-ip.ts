/**
 * Alamat IP klien untuk pembatas laju. Elemen PERTAMA X-Forwarded-For diisi klien dan mudah dipalsukan; yang dipercaya
 * adalah elemen TERAKHIR, yaitu yang ditambahkan proxy terdekat (Vercel, Cloudflare Tunnel, nginx). Tanpa proxy header ini
 * tetap bisa dipalsukan, jadi pemakai fungsi ini juga memasang batas keseluruhan.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return chain.at(-1) ?? headers.get("x-real-ip")?.trim() ?? "lokal";
}
