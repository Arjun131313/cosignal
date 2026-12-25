import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { FOOTER_NAV, PUBLIC_NAV } from "./site-nav";
import { PUBLIC_PAGES } from "./public-pages";

afterEach(() => vi.unstubAllEnvs());

describe("what search engines may see", () => {
  it("is nothing until the site is made public", () => {
    vi.stubEnv("SITE_PUBLIC", "");
    expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(sitemap()).toEqual([]);
  });
  it("is never a member, a shared record or a private link", () => {
    vi.stubEnv("SITE_PUBLIC", "on");
    const { disallow } = robots().rules as { disallow: string[] };
    for (const p of ["/app/", "/admin/", "/shared/", "/join", "/invitation"]) expect(disallow).toContain(p);
    expect(sitemap().some((s) => /\/(app|admin|shared|operators)\//.test(s.url))).toBe(false);
  });
});

it("every public page and menu link leads to a page that exists", () => {
  const links = [...PUBLIC_PAGES, ...PUBLIC_NAV.map((n) => n.href), ...FOOTER_NAV.flatMap((g) => g.links.map((l) => l.href))];
  for (const href of links) expect(existsSync(`src/app${href === "/" ? "" : href}/page.tsx`) || existsSync(`src/app/(auth)${href}/page.tsx`), href).toBe(true);
});

it("closes every address while the site is being worked on, and says so to machines", async () => {
  vi.stubEnv("MAINTENANCE", "on");
  const res = await proxy(new NextRequest("https://example.test/app/deals"));
  expect(res.status).toBe(503);
  expect(res.headers.get("x-middleware-rewrite")).toBe("https://example.test/unavailable");
  vi.stubEnv("MAINTENANCE", "");
  expect((await proxy(new NextRequest("https://example.test/"))).status).toBe(200);
});
