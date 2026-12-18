import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Uji "hapus komentar dari Cek Video": rute /api/scan/moderate dan rejectComments (batch ke YouTube). */

const authMock = vi.hoisted(() => ({ getAuthState: vi.fn() }));
const ownershipMock = vi.hoisted(() => ({ ownsChannel: vi.fn() }));
const prismaMock = vi.hoisted(() => ({ youtubeConnection: { findUnique: vi.fn() } }));

vi.mock("@/lib/auth/dal", () => authMock);
vi.mock("@/lib/scan/ownership", () => ownershipMock);
vi.mock("@jagalive/db", () => ({ prisma: prismaMock }));
vi.mock("@jagalive/engine", () => ({ decryptSecret: (s: string) => `plain-${s}`, encryptSecret: (s: string) => s }));

import { POST } from "@/app/api/scan/moderate/route";

const VIDEO = "OXr9HwyYqaI";
const OWNER_CHANNEL = "UCrakaPlaysID00000000001";
let calls: { url: URL; method: string }[] = [];
let ip = 0;

function json(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function request(body: unknown) {
  return new Request("http://localhost/api/scan/moderate", { method: "POST", body: JSON.stringify(body), headers: { "x-forwarded-for": `10.0.0.${ip++}` } });
}

beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("YOUTUBE_API_BASE", "https://yt.test/v3");
  vi.stubEnv("GOOGLE_TOKEN_URL", "https://oauth.test/token");
  calls = [];
  authMock.getAuthState.mockResolvedValue({ user: { id: `user-${ip}`, role: "CREATOR" }, failure: null });
  ownershipMock.ownsChannel.mockImplementation(async (_user: string, channelId: string) => channelId === OWNER_CHANNEL);
  prismaMock.youtubeConnection.findUnique.mockResolvedValue({ refreshTokenEnc: "enc", scope: "https://www.googleapis.com/auth/youtube.force-ssl" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      calls.push({ url, method: init?.method ?? "GET" });
      if (url.hostname === "oauth.test") return json({ access_token: "tok" });
      if (url.pathname.endsWith("/videos")) {
        const owner = url.searchParams.get("id") === VIDEO ? OWNER_CHANNEL : "UCorangLain0000000000000";
        return json({ items: [{ snippet: { channelId: owner } }] });
      }
      if (url.pathname.endsWith("/comments/setModerationStatus")) return json(null, 204);
      return json({ error: { errors: [{ reason: "notFound" }] } }, 404);
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/scan/moderate", () => {
  it("menolak pengunjung yang belum login", async () => {
    authMock.getAuthState.mockResolvedValue({ user: null, failure: null });
    const res = await POST(request({ videoId: VIDEO, commentIds: ["Ugabc123"] }));
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("menolak input tidak sah", async () => {
    expect((await POST(request({ videoId: "pendek", commentIds: ["Ugabc123"] }))).status).toBe(400);
    expect((await POST(request({ videoId: VIDEO, commentIds: [] }))).status).toBe(400);
    expect((await POST(request({ videoId: VIDEO, commentIds: ["<script>"] }))).status).toBe(400);
  });

  it("menolak video yang bukan milik channel pengguna, tanpa memanggil setModerationStatus", async () => {
    const res = await POST(request({ videoId: "AAAAAAAAAAA", commentIds: ["Ugabc123"] }));
    expect(res.status).toBe(403);
    expect(calls.some((c) => c.url.pathname.endsWith("setModerationStatus"))).toBe(false);
  });

  it("pemilik video: komentar ditolak per 50 ID, banAuthor diteruskan", async () => {
    const ids = Array.from({ length: 120 }, (_, i) => `Ugkomentar${i}`);
    const res = await POST(request({ videoId: VIDEO, commentIds: ids, banAuthor: true }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { rejected: string[]; failed: unknown[] };
    expect(body.rejected).toHaveLength(120);
    expect(body.failed).toHaveLength(0);
    const posts = calls.filter((c) => c.url.pathname.endsWith("setModerationStatus"));
    expect(posts).toHaveLength(3);
    expect(posts.every((c) => c.method === "POST")).toBe(true);
    expect(posts[0]!.url.searchParams.get("id")!.split(",")).toHaveLength(50);
    expect(posts[0]!.url.searchParams.get("moderationStatus")).toBe("rejected");
    expect(posts[0]!.url.searchParams.get("banAuthor")).toBe("true");
  });

  it("izin YouTube belum tersambung → 409 dengan petunjuk", async () => {
    prismaMock.youtubeConnection.findUnique.mockResolvedValue(null);
    const res = await POST(request({ videoId: VIDEO, commentIds: ["Ugabc123"] }));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toMatch(/Channel & Bot/);
  });
});
