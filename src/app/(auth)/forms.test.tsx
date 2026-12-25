import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({
  signInAction: vi.fn(),
  signUpAction: vi.fn(),
  resetRequestAction: vi.fn(),
  confirmAgainAction: vi.fn(),
  updatePasswordAction: vi.fn(),
}));

import { SignInForm } from "./forms";

function nextField(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>('input[name="next"]')!.value;
}

describe("SignInForm", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("uses the page asked for when the server passes it", () => {
    const { container } = render(<SignInForm next="/app/deals" />);
    expect(nextField(container)).toBe("/app/deals");
  });

  it("reads the page asked for from the address while the page is still loading", () => {
    window.history.replaceState(null, "", "/sign-in?next=%2Fapp%2Ftrack-record");
    const { container } = render(<SignInForm />);
    expect(nextField(container)).toBe("/app/track-record");
  });

  it("falls back to the dashboard when nothing was asked for", () => {
    window.history.replaceState(null, "", "/sign-in");
    const { container } = render(<SignInForm />);
    expect(nextField(container)).toBe("/app");
  });
});
