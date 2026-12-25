import { expect, it } from "vitest";
import { applicantState, filterApplicants, inviteStatus, sharedNames } from "./invites";

it("works out where an invitation has got to", () => {
  const base = { used_at: null, revoked_at: null, expires_at: "2027-01-10T00:00:00+00:00" };
  expect(inviteStatus(base, "2027-01-09T00:00:00.000Z")).toBe("waiting");
  expect(inviteStatus(base, "2027-01-11T00:00:00.000Z")).toBe("expired");
  expect(inviteStatus({ ...base, used_at: "2027-01-02" }, "2027-02-01T00:00:00.000Z")).toBe("used");
  expect(inviteStatus({ ...base, revoked_at: "2027-01-02" }, "2027-02-01T00:00:00.000Z")).toBe("withdrawn");
});

it("narrows the list of applications", () => {
  const row = (email: string, more = {}) => ({ email, name: "", reference: "APP-2", side: "investor" as const, confirmed_at: "2027-01-01", invited_at: null, assigned_to: null, ...more });
  const rows = [row("a@example.test", { name: "Asha P" }), row("b@example.test", { side: "operator", confirmed_at: null, name: "asha p " }), row("c@example.test", { invited_at: "2027-01-02", assigned_to: "s1" })];
  expect(rows.map(applicantState)).toEqual(["ready", "unconfirmed", "invited"]);
  const emails = (f: Parameters<typeof filterApplicants>[1]) => filterApplicants(rows, f).map((r) => r.email[0]).join("");
  expect(emails({})).toBe("abc");
  expect(emails({ state: "ready" })).toBe("a");
  expect(emails({ side: "operator" })).toBe("b");
  expect(emails({ who: "nobody" })).toBe("ab");
  expect(emails({ who: "s1", q: "C@" })).toBe("c");
  expect([...sharedNames(rows)]).toEqual(["asha p"]);
});
