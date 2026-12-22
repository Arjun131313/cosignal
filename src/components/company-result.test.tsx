import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getFixtureBundle } from "@/lib/companies-house/fixtures";
import { mapCompaniesHouse } from "@/lib/companies-house/map";
import { CompanyResult } from "./company-result";

function rows(num: string, ownerName: string) {
  const m = mapCompaniesHouse(getFixtureBundle(num)!, { ownerId: "u1", ownerName, source: "fixture", checkedAt: "2027-03-03T10:00:00.000Z" });
  return { company: { id: "c1", charges_read_at: null, watch_tried_at: null, proven_at: null, ...m.company }, officers: m.officers.map((o, i) => ({ id: `o${i}`, company_id: "c1", ...o })) };
}

describe("CompanyResult", () => {
  it("states source, date and limits, and flags a director match for staff review", () => {
    const { company, officers } = rows("ZZ000001", "Alex Tester");
    render(<CompanyResult company={company} officers={officers} />);
    expect(screen.getByText(/fictional test data \(not Companies House\) on 3 March 2027 at 10:00/)).toBeInTheDocument();
    expect(screen.getByText(/Not an audit of the business/)).toBeInTheDocument();
    expect(screen.getByText("Possible match, to be reviewed by staff")).toBeInTheDocument();
  });
  it("shows insolvency and overdue accounts plainly", () => {
    const { company, officers } = rows("ZZ000003", "Someone Else");
    render(<CompanyResult company={company} officers={officers} />);
    expect(screen.getByText("Yes, recorded")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText("No active director matched your name")).toBeInTheDocument();
  });
});
