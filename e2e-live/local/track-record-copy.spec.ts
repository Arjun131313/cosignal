import { expect, test } from "@playwright/test";
import { sharedLoan } from "./loan";
import { api, isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

const setSwitch = (enabled: boolean) => api("/rest/v1/platform_switches?key=eq.public_track_records", { enabled }, "PATCH");

test("an operator prints their record, and a bank opens a link only while that is switched on", async ({ browser }) => {
  test.setTimeout(180_000);
  const [olga, ned] = await Promise.all([person(browser, "Olga Print", { roles: ["operator"] }), person(browser, "Ned Quiet", { roles: ["investor"] })]);
  await sharedLoan(olga, ned, "Secret Street (fictional)");

  await olga.goto("/app/track-record");
  await expect(olga.getByText("without an account", { exact: false })).toHaveCount(0);
  await olga.getByRole("link", { name: "Print or save as PDF" }).click();
  await expect(olga.getByText("Loan started March 2026")).toBeVisible();
  await olga.reload(); // Next.js keeps the page before this one, hidden
  await expect(olga.getByText("Loan started March 2026")).toBeVisible();
  await expect(olga.getByText("Secret Street", { exact: false })).toHaveCount(0);
  await expect(olga.getByText("Ned Quiet")).toHaveCount(0);
  await noA11yProblems(olga);

  await setSwitch(true);
  try {
    await olga.goto("/app/track-record", { waitUntil: "networkidle" });
    await olga.getByLabel("Who is this link for?").fill("High street bank");
    await olga.getByLabel(/Let people open it without an account/).check();
    await olga.getByRole("button", { name: "Make a link" }).click();
    const url = (await olga.getByTestId("share-url").innerText()).trim();
    expect(new URL(url).pathname).toMatch(/^\/shared\/[0-9a-f]{32}$/);
    const bank = await (await browser.newContext()).newPage();
    await bank.goto(url);
    await expect(bank.getByRole("heading", { name: "Olga Print" })).toBeVisible();
    await expect(bank.getByText("Loan started March 2026")).toBeVisible();
    await expect(bank.getByText("Secret Street", { exact: false })).toHaveCount(0);
    await expect(bank.getByTestId("demo-banner")).toBeVisible();
    await noA11yProblems(bank);
    await setSwitch(false);
    await bank.reload();
    await expect(bank.getByText("This link does not open here")).toBeVisible();
  } finally {
    await setSwitch(false);
  }
});
