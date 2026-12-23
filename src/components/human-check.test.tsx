import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TOKEN_FIELD, humanToken } from "@/lib/human-check";
import { HumanCheck } from "./human-check";

afterEach(() => {
  vi.unstubAllEnvs();
  delete window.turnstile;
  document.head.querySelectorAll("script").forEach((s) => s.remove());
});

describe("the check that someone is a person", () => {
  it("is off, and asks nothing, until a key is set", () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    const { container } = render(<HumanCheck attempt={1} />);
    expect(container).toBeEmptyDOMElement();
    expect(document.head.querySelector("script")).toBeNull();
    expect(humanToken(new FormData())).toEqual({});
  });

  it("stops a form without a token, and passes one on", () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "key");
    expect(humanToken(new FormData()).waiting?.ok).toBe(false);
    const f = new FormData();
    f.set(TOKEN_FIELD, "abc");
    expect(humanToken(f)).toEqual({ token: "abc" });
  });

  it("says so when it cannot load, then loads on another try and gets a new token after each answer", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "key");
    const one = render(<HumanCheck attempt={1} />);
    document.head.querySelector("script")!.dispatchEvent(new Event("error"));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not load");
    one.unmount();
    document.head.querySelector("script")!.remove();

    const t = { render: vi.fn(() => "w1"), reset: vi.fn(), remove: vi.fn() };
    const two = render(<HumanCheck attempt={1} />);
    window.turnstile = t;
    document.head.querySelector("script")!.dispatchEvent(new Event("load"));
    await waitFor(() => expect(t.render).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({ sitekey: "key", "response-field-name": TOKEN_FIELD })));
    expect(t.reset).not.toHaveBeenCalled();
    two.rerender(<HumanCheck attempt={2} />);
    expect(t.reset).toHaveBeenCalledWith("w1");
    two.unmount();
    expect(t.remove).toHaveBeenCalledWith("w1");
  });
});
