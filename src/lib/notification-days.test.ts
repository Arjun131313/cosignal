import { expect, it } from "vitest";
import { byDay } from "./notification-days";

it("groups by UK day, so late evening in summer time falls on the next day", () => {
  const rows = [{ created_at: "2027-07-02T09:00:00Z" }, { created_at: "2027-07-01T23:30:00Z" }, { created_at: "2027-07-01T10:00:00Z" }];
  expect(byDay(rows).map((d) => [d.day, d.items.length])).toEqual([
    ["2 July 2027", 2],
    ["1 July 2027", 1],
  ]);
});
