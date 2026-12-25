import { describe, expect, it } from "vitest";
import { visitName, visitSource } from "./visits";

describe("counting visitors", () => {
  it("knows a few pages and no private ones", () => {
    expect(visitName("/pricing")).toBe("pricing");
    expect(visitName("/app/deals/1")).toBeNull();
    expect(visitName("/shared/abc")).toBeNull();
  });
  it("turns an address into one of five words", () => {
    const from = (r: string) => visitSource(r, "cosignal.test");
    expect(from("")).toBe("direct");
    expect(from("https://www.google.co.uk/")).toBe("search_engine");
    expect(from("https://www.linkedin.com/feed")).toBe("social");
    expect(from("https://t.co/abc")).toBe("social");
    expect(from("https://news.example.test/?email=a")).toBe("other_site");
    expect(from("https://cosignal.test/")).toBe("this_site");
  });
});
