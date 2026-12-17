import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SetupNotice } from "./setup-notice";
import { ScopedBadge } from "./ui";

describe("ScopedBadge", () => {
  it("always shows what was checked and its limit", () => {
    render(<ScopedBadge ok title="Company record read" detail="Read from Companies House on 3 March 2027." limit="Not an audit of the business." />);
    expect(screen.getByText("Company record read")).toBeInTheDocument();
    expect(screen.getByText(/3 March 2027/)).toBeInTheDocument();
    expect(screen.getByText("Not an audit of the business.")).toBeInTheDocument();
    expect(screen.getByTestId("scoped-badge").className).toContain("bg-signal-50");
  });
  it("does not use signal green for unconfirmed results", () => {
    render(<ScopedBadge ok="warn" title="Possible match, reviewed by staff" detail="x" limit="y" />);
    expect(screen.getByTestId("scoped-badge").className).not.toContain("signal");
  });
});

describe("SetupNotice", () => {
  it("names the variables to set", () => {
    render(<SetupNotice />);
    expect(screen.getByText("Supabase not configured")).toBeInTheDocument();
    expect(screen.getByText("NEXT_PUBLIC_SUPABASE_URL")).toBeInTheDocument();
  });
});
