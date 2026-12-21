import { expect, it } from "vitest";
import { inviteStatus } from "./invites";

it("works out where an invitation has got to", () => {
  const base = { used_at: null, revoked_at: null, expires_at: "2027-01-10T00:00:00+00:00" };
  expect(inviteStatus(base, "2027-01-09T00:00:00.000Z")).toBe("waiting");
  expect(inviteStatus(base, "2027-01-11T00:00:00.000Z")).toBe("expired");
  expect(inviteStatus({ ...base, used_at: "2027-01-02" }, "2027-02-01T00:00:00.000Z")).toBe("used");
  expect(inviteStatus({ ...base, revoked_at: "2027-01-02" }, "2027-02-01T00:00:00.000Z")).toBe("withdrawn");
});
