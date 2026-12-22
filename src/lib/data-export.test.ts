import { describe, expect, it } from "vitest";
import { exportAsJson, exportAsPage } from "./data-export";

const at = new Date("2027-03-03T14:05:00Z");

describe("a member's copy of their data", () => {
  it("shows what other people typed as text, never as code", () => {
    const html = exportAsPage({ loan_records: [{ title: `<img src=x onerror="alert(1)">`, messages: [{ message: "<script>x</script> & 'so on'" }] }] }, at);
    expect(html).not.toMatch(/<img|<script/);
    expect(html).toContain("&#60;script&#62;x&#60;/script&#62; &#38; &#39;so on&#39;");
  });

  it("uses plain labels, UK dates and yes or no", () => {
    const html = exportAsPage({ account: { phone_verified: false, joined_at: "2027-03-03T14:05:00.123456+00:00" }, checks: [{ start_date: "2027-03-03" }] }, at);
    expect(html).toContain("<dt>Phone verified</dt><dd>No</dd>");
    expect(html).toContain("3 March 2027 at 14:05");
    expect(html).toContain("<dt>Start date</dt><dd>3 March 2027</dd>");
  });

  it("puts the name first and long lists last", () => {
    const html = exportAsPage({ loan_records: [{ history: [{ note: "Late" }], status: "active", title: "Bridge" }] }, at);
    expect(html.indexOf("Bridge")).toBeLessThan(html.indexOf("active"));
    expect(html.indexOf("active")).toBeLessThan(html.indexOf("Late"));
  });

  it("says so when a section is empty, and never drops one it does not know", () => {
    const html = exportAsPage({ listings: [], something_new: "kept" }, at);
    expect(html).toContain("<h2>Your listings</h2>\n<div>Nothing recorded</div>");
    expect(html).toContain("<h2>Something new</h2>\n<div>kept</div>");
  });

  it("the other file is plain JSON with the same facts and the same limits", () => {
    const j = JSON.parse(exportAsJson({ roles: [{ role: "investor" }] }, at));
    expect(j).toMatchObject({ made_at: "2027-03-03T14:05:00.000Z", roles: [{ role: "investor" }] });
    expect(j.not_in_this_copy.length).toBeGreaterThan(3);
  });
});
