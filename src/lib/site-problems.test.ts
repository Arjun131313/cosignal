import { describe, expect, it } from "vitest";
import { onceOnly, problemFrom, recordProblem } from "./site-problems";

describe("what staff are told about a failure", () => {
  it("names the kind of page and the visitor's reference", () => {
    expect(problemFrom(Object.assign(new Error("x"), { digest: "2338461" }), { routePath: "/app/deals/[id]/page", routeType: "render" })).toEqual({ p_route: "/app/deals/[id]", p_reference: "2338461", p_kind: "page" });
    expect(problemFrom("boom", { routePath: "/(auth)/sign-in/page", routeType: "action" })).toEqual({ p_route: "/sign-in", p_reference: "none", p_kind: "action" });
    expect(problemFrom(null, { routePath: "/page", routeType: "render" }).p_route).toBe("/");
  });

  it("never passes on the error's own words", () => {
    const words = "duplicate key: olivia@example.test";
    expect(JSON.stringify(problemFrom(Object.assign(new Error(words), { digest: words }), { routePath: "/app/page", routeType: "render" }))).not.toContain("olivia");
  });

  it("does nothing without the server key, and a failed save causes no second failure", async () => {
    const p = problemFrom("x", { routePath: "/page", routeType: "render" });
    await expect(recordProblem(null, p)).resolves.toBeUndefined();
    const broken = { rpc: () => ({ abortSignal: () => Promise.reject(new Error("down")) }) } as unknown as Parameters<typeof recordProblem>[0];
    await expect(recordProblem(broken, p)).resolves.toBeUndefined();
  });

  it("counts one failed visit once, and the next visit again", () => {
    const first = onceOnly();
    expect(first("1", "react-server-components", 0)).toBe(true);
    expect(first("1", "server-rendering", 50)).toBe(false);
    expect(first("1", "react-server-components", 900)).toBe(true);
    expect(first("2", "server-rendering", 950)).toBe(true);
  });
});
