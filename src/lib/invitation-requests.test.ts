import { expect, it } from "vitest";
import { invitationEmail, invitationRequestSchema } from "./invitation-requests";

it("tidies the address and refuses roles we do not offer", () => {
  expect(invitationRequestSchema.parse({ email: " A@Example.test ", side: "operator", about: "" }).email).toBe("a@example.test");
  expect(invitationRequestSchema.safeParse({ email: "a@example.test", side: "staff", about: "" }).success).toBe(false);
  expect(invitationRequestSchema.safeParse({ email: "a@example.test", side: "investor", about: "x".repeat(501) }).success).toBe(false);
});

it("an odd address cannot add another recipient to the email", () => {
  const href = invitationEmail("a?cc=b@example.test", "AAAA-BBBB", "Brand", "https://example.test");
  expect(href).toContain("mailto:a%3Fcc%3Db%40example.test?subject=");
  expect(decodeURIComponent(href)).toContain("Your code is AAAA-BBBB.");
});
