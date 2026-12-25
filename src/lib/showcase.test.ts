import { describe, expect, it } from "vitest";
import type { ShownPicture } from "./database.types";
import { REGIONS } from "./marketplace/types";
import { MAP_H, MAP_W, project } from "./marketplace/uk-map";
import { REGION_POINTS, firstPicture } from "./showcase";

const pic = (p: Partial<ShownPicture>): ShownPicture => ({ id: "x", operator_id: "o", kind: "listing", listing_id: null, caption: "c", ...p });

describe("showcase", () => {
  it("puts every area on the map, none on top of another", () => {
    const at = REGIONS.map((r) => project(...REGION_POINTS[r]));
    for (const p of at) expect(p.x > 0 && p.x < MAP_W && p.y > 0 && p.y < MAP_H).toBe(true);
    at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(24)));
  });
  it("finds the first photo of a listing, and a portrait but never a logo in its place", () => {
    const all = [pic({ id: "1", listing_id: "a" }), pic({ id: "2", listing_id: "a" }), pic({ id: "3", kind: "logo" })];
    expect(firstPicture(all, { listing: "a" })?.id).toBe("1");
    expect(firstPicture(all, { listing: "b" })).toBeUndefined();
    expect(firstPicture(all, { operator: "o", kind: "portrait" })).toBeUndefined();
    expect(firstPicture(null, { listing: "a" })).toBeUndefined();
  });
});
