import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { sharedLoan } from "./loan";
import { isLocal, person } from "./people";

test.skip(!isLocal, "local copy not running");

/** The local copy only: pretend the investor joined three months ago, which no page can do. */
function joinedLongAgo(ids: string[]) {
  const list = ids.map((id) => `'${id.replace(/[^0-9a-f-]/g, "")}'`).join(",");
  execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", process.env.LOCAL_DB ?? "cosignal_local", "-c",
    `set session_replication_role = replica; update public.deals set accepted_at = now() - interval '3 months' where id in (${list});`]);
}

test("the operator checks last month's drafts, sends them together, and each investor sees their own", async ({ browser }) => {
  test.setTimeout(150_000);
  const olga = await person(browser, "Olga Monthly", { roles: ["operator"] });
  const ivan = await person(browser, "Ivan Monthly", { roles: ["investor"] });
  const ines = await person(browser, "Ines Monthly", { roles: ["investor"] });
  const one = await sharedLoan(olga, ivan, "Mill Street", "2025-06-01");
  const two = await sharedLoan(olga, ines, "Dock Road");
  await olga.goto("/app/monthly-updates");
  await expect(olga.getByText("No drafts yet")).toBeVisible();
  joinedLongAgo([one, two].map((p) => p.split("/").pop()!));

  await olga.goto("/app");
  await olga.getByRole("link", { name: "Check and send" }).click();
  await olga.waitForLoadState("networkidle");
  const mill = olga.getByTestId("monthly-facts").filter({ hasText: "Overdue" });
  await expect(mill).toContainText("Overdue. It was due 1 June 2026");
  await expect(mill).toContainText("No steps, requests for more time");

  if (process.env.SHOT) await olga.screenshot({ path: process.env.SHOT, fullPage: true });
  await olga.getByLabel(/The same words/).fill("Second fix is finished and decorating starts on Monday.");
  await olga.getByLabel("Work complete (%)").first().fill("70");
  await olga.getByLabel("Work complete (%)").last().fill("40");
  await olga.getByLabel(/Running late/).first().fill("0");
  await olga.getByRole("button", { name: "Send the ticked updates" }).click();
  await expect(olga.getByText(/Nothing was sent\. .*say how many months late/)).toBeVisible();
  await olga.getByLabel(/Running late/).last().fill("6");
  await olga.getByLabel("What happened, in your own words").last().fill("Refinance offer received, waiting for the valuation.");
  await olga.getByRole("button", { name: "Send the ticked updates" }).click();
  await expect(olga.getByText(/Every update for .* has been sent/)).toBeVisible();
  await expect(olga.getByRole("button", { name: /Copy as text for/ })).toHaveCount(2);

  await ivan.goto("/app/notifications");
  await expect(ivan.getByText("There is a progress update on one of your loans.").first()).toBeVisible();
  await ivan.goto(`${one}#updates`);
  const seen = ivan.getByRole("list", { name: "Progress updates" });
  await expect(seen).toContainText("Update for ");
  await expect(seen).toContainText("Overdue. It was due 1 June 2026");
  await expect(seen).toContainText("Refinance offer received");
  await expect(ivan.getByText("Dock Road")).toHaveCount(0);
  await ines.goto(`${two}#updates`);
  await ines.reload();
  await expect(ines.getByRole("list", { name: "Progress updates" })).toContainText("decorating starts on Monday");
  await expect(ines.getByText("Mill Street")).toHaveCount(0);
  await olga.setViewportSize({ width: 390, height: 844 });
  expect(await olga.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
