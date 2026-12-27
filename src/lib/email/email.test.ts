import { describe, expect, it, vi } from "vitest";
import { sendWaitingEmails } from "./send";
import { letterFor, renderEmail } from "./templates";

const SITE = "https://example.test";
const CODE = "1A2B3C4D5E6F7A8B";
const job = (kind: string, details: Record<string, string | number> = {}, first_name = "") => ({ kind, details, first_name });

describe("emails", () => {
  it("puts private codes after the #, where web logs never see them", () => {
    for (const kind of ["confirm_application", "application_received", "application_link", "invitation", "list_welcome"]) {
      const { html, text } = renderEmail(job(kind, { code: CODE, reference: "APP-22222222", side: "operator" }), SITE)!;
      expect(text).toMatch(/https:\/\/example\.test\/[a-z/-]+#1A2B-3C4D-5E6F-7A8B/);
      expect(html).not.toMatch(/\?[^"]*1A2B/);
    }
  });
  it("says who is answerable for the news list, and only there", () => {
    const list = { name: "Fictional Person", contact: "hello@example.test" };
    const job = (kind: string) => ({ kind, first_name: "", details: { code: "A".repeat(16), reference: "APP-1" } });
    expect(renderEmail(job("list_welcome"), "https://x.test", list)!.text).toContain("Fictional Person is answerable for this list. Write to hello@example.test.");
    expect(renderEmail(job("confirm_application"), "https://x.test", list)!.text).not.toContain("Fictional Person");
  });

  it("names the role, and says finding members is a demonstration", () => {
    const { text, subject } = renderEmail(job("invitation", { code: CODE, side: "operator" }), SITE)!;
    expect(subject).toBe("Your invitation to Gablevest");
    expect(text).toMatch(/as (a|an) .*operator/);
    expect(text).toContain("Finding other members is a demonstration");
  });
  it("an alert says what sort of thing happened, and nothing that identifies anyone", () => {
    const { text, subject } = renderEmail(job("alert", { alert: "loan_message" }, "Asha"), SITE)!;
    expect(subject).toBe("Something new on your account");
    expect(text).toContain("Hello Asha,");
    expect(text).toContain("You have a new message about one of your loans.");
    expect(text).toContain("/app/account/emails");
  });
  it("cannot be made to carry markup through a name", () => {
    expect(renderEmail(job("summary", { alerts: 1, how_often: "daily" }, "<img src=x>"), SITE)!.html).not.toContain("<img");
  });
  it("does not send a kind it does not know", () => expect(letterFor(job("mystery"))).toBeNull());
});

describe("sending", () => {
  const settings = { key: "k", from: "a@example.test", site: SITE };
  const admin = (jobs: unknown[]) => {
    const rpc = vi.fn(async (fn: string, args?: unknown) => (void args, fn === "take_emails" ? { data: jobs, error: null } : { data: null, error: null }));
    return { rpc, client: { rpc } as never };
  };
  const waiting = { id: "id-1", to_email: "b@example.test", ...job("already_member") };

  it("sends each once, with its own key, and writes down that it went", async () => {
    const { rpc, client } = admin([waiting]);
    const post = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendWaitingEmails(client, settings, post as never)).toEqual({ sent: 1, failed: 0, problems: [] });
    const [, init] = post.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get("idempotency-key")).toBe("id-1");
    expect(rpc).toHaveBeenLastCalledWith("finish_email", { p_id: "id-1", p_sent: true, p_problem: null, p_give_up: false });
  });
  it("tries again after a busy answer, gives up on a refused address, and never logs it", async () => {
    for (const [status, giveUp] of [[500, false], [422, true]] as const) {
      const { rpc, client } = admin([waiting]);
      const r = await sendWaitingEmails(client, settings, (async () => new Response("b@example.test is bad", { status })) as never);
      expect(r.failed).toBe(1);
      expect(r.problems.join()).not.toContain("@");
      expect(rpc).toHaveBeenLastCalledWith("finish_email", { p_id: "id-1", p_sent: false, p_problem: `email service answered ${status}`, p_give_up: giveUp });
    }
  });
  it("keeps every email for later when our key, domain or daily limit is refused", async () => {
    for (const status of [401, 403, 429]) {
      const { rpc, client } = admin([waiting, { ...waiting, id: "id-2" }]);
      const post = vi.fn(async () => new Response("no", { status }));
      const problem = `email service answered ${status}`;
      expect(await sendWaitingEmails(client, settings, post as never)).toEqual({ sent: 0, failed: 2, problems: [problem] });
      expect(post).toHaveBeenCalledTimes(1);
      expect(rpc.mock.calls.slice(1)).toEqual([["hold_email", { p_id: "id-1", p_problem: problem }], ["hold_email", { p_id: "id-2", p_problem: problem }]]);
    }
  });
  it("gives up on a kind it does not know", async () => {
    const { rpc, client } = admin([{ ...waiting, kind: "mystery" }]);
    const post = vi.fn();
    await sendWaitingEmails(client, settings, post as never);
    expect(post).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenLastCalledWith("finish_email", expect.objectContaining({ p_give_up: true }));
  });
});
