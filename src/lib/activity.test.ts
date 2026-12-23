import { describe, expect, it } from "vitest";
import { describeAction, describeReason, readBefore, targetHref } from "./activity";

const ID = "00000000-0000-4000-8000-000000000001";

describe("activity log", () => {
  it("turns codes into words", () => {
    expect(describeAction("member.suspension_lifted")).toBe("Member suspension lifted");
    // "Staff member opened" would read as if a member of staff had been opened.
    expect(describeAction("staff.member_opened")).toBe("Member opened");
    expect(describeAction("")).toBe("Unknown");
    expect(describeAction("mfa.enrolled")).toBe("Authenticator app set up");
    expect(describeAction("mfa.verified")).toBe("Signed in with an authenticator app code");
    expect(describeReason("totp")).toBeNull();
    expect(describeReason("Lost phone")).toBe("Lost phone");
  });
  it("links only to members and loans, and only with a proper id", () => {
    expect(targetHref(`member:${ID}`)).toBe(`/admin/members/${ID}`);
    expect(targetHref(`deal:${ID}`)).toBe(`/admin/loans/${ID}`);
    for (const t of [null, `share:${ID}`, "member:../../x", `member:${ID}/x`]) expect(targetHref(t)).toBeNull();
  });
  it("reads a page marker safely", () => {
    expect(readBefore("120")).toBe(120);
    for (const v of [undefined, "", "0", "-1", "1e9", "1;drop", ["1"]]) expect(readBefore(v)).toBeNull();
  });
});
