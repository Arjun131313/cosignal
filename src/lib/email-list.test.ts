import { describe, expect, it } from "vitest";
import { listAsCsv, listNotice } from "./email-list";

describe("email list", () => {
  it("names who is answerable and how to reach them", () => {
    const text = JSON.stringify(listNotice({ name: "Example Records Ltd", contact: "hello@example.test" }));
    expect(text).toContain("Example Records Ltd");
    expect(text).toContain("hello@example.test");
    expect(text).toContain("ico.org.uk");
  });

  it("writes one line for each person, and says investor rather than lender", () => {
    expect(listAsCsv([{ email: "ivy@example.test", side: "lender", agreed_at: "2026-12-25T09:00:00Z", wording: "v1" }])).toBe("email,joined as,agreed at,wording version\r\nivy@example.test,investor,2026-12-25T09:00:00Z,v1\r\n");
    expect(listAsCsv([])).toBe("email,joined as,agreed at,wording version\r\n");
  });
});
