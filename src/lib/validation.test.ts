import { describe, expect, it } from "vitest";
import { companyNumberSchema, dealSchema, emailListSchema, fieldErrorsFrom, joinDealSchema, messageSchema, milestoneEventSchema, newPasswordSchema, normaliseCompanyNumber, profileSchema, rolesSchema, signInSchema, signUpSchema, termsSchema, totpCodeSchema } from "./validation";

const good = { fullName: "Alex Tester", email: "Alex@Example.com ", password: "long enough 123", inviteCode: "1a2b-3c4d-5e6f-7a8b", terms: "on" };

describe("signUpSchema", () => {
  it("accepts valid input and normalises the email", () => {
    const r = signUpSchema.parse(good);
    expect(r.email).toBe("alex@example.com");
  });
  it.each([
    [{ ...good, fullName: "A" }, "fullName"],
    [{ ...good, email: "not-an-email" }, "email"],
    [{ ...good, password: "short1" }, "password"],
    [{ ...good, password: "no numbers here at all" }, "password"],
    [{ ...good, terms: undefined }, "terms"],
    [{ ...good, inviteCode: "1234" }, "inviteCode"],
  ])("rejects bad %s", (input, field) => {
    const r = signUpSchema.safeParse(input);
    expect(r.success).toBe(false);
    expect(r.error!.issues.some((i) => i.path[0] === field)).toBe(true);
  });
});

describe("other auth schemas", () => {
  it("requires a password to sign in", () => {
    expect(signInSchema.safeParse({ email: "a@example.com", password: "" }).success).toBe(false);
  });
  it("requires matching new passwords", () => {
    const r = newPasswordSchema.safeParse({ password: "long enough 123", confirm: "long enough 124" });
    expect(r.success).toBe(false);
    expect(r.error!.issues[0].path).toEqual(["confirm"]);
  });
});

describe("profileSchema", () => {
  it("turns blank optional fields into null", () => {
    expect(profileSchema.parse({ fullName: " Alex Tester ", country: "", location: "  ", bio: "" })).toEqual({ fullName: "Alex Tester", country: null, location: null, bio: null });
  });
  it("limits the bio to 1,000 characters", () => {
    expect(profileSchema.safeParse({ fullName: "Alex Tester", bio: "x".repeat(1001) }).success).toBe(false);
  });
});

describe("rolesSchema", () => {
  it("needs at least one known role", () => {
    expect(rolesSchema.safeParse({ roles: [] }).success).toBe(false);
    expect(rolesSchema.safeParse({ roles: ["banker"] }).success).toBe(false);
    expect(rolesSchema.safeParse({ roles: ["investor", "operator"] }).success).toBe(true);
  });
});

describe("company numbers", () => {
  it("normalises case, spaces and short numeric numbers", () => {
    expect(normaliseCompanyNumber(" zz 000001 ")).toBe("ZZ000001");
    expect(normaliseCompanyNumber("1234567")).toBe("01234567");
  });
  it("matches the database pattern ^[A-Z0-9]{8}$", () => {
    expect(companyNumberSchema.parse({ companyNumber: "zz000001" }).companyNumber).toBe("ZZ000001");
    expect(companyNumberSchema.safeParse({ companyNumber: "ZZ-0001" }).success).toBe(false);
    expect(companyNumberSchema.safeParse({ companyNumber: "ZZ0000011" }).success).toBe(false);
  });
});

describe("totpCodeSchema", () => {
  it("accepts six digits, with spaces removed", () => {
    expect(totpCodeSchema.parse({ code: "123 456" }).code).toBe("123456");
    expect(totpCodeSchema.safeParse({ code: "12345" }).success).toBe(false);
    expect(totpCodeSchema.safeParse({ code: "abcdef" }).success).toBe(false);
  });
});

describe("stage 2 schemas", () => {
  const terms = { amount: "£25,000", rate: "9.5%", termMonths: "12", startOn: "2027-03-03" };
  it("parses a loan record in friendly formats", () => {
    const r = dealSchema.safeParse({ ...terms, title: "Bridging loan, ZZ1 Test Street", side: "operator" });
    expect(r.success && r.data).toEqual({ amount: 25000, rate: 9.5, termMonths: 12, startOn: "2027-03-03", title: "Bridging loan, ZZ1 Test Street", side: "operator" });
  });
  it("rejects bad terms with plain-English messages", () => {
    const r = dealSchema.safeParse({ amount: "lots", rate: "9.555", termMonths: "0", startOn: "", title: "x", side: "lender" });
    expect(r.success).toBe(false);
    const errs = fieldErrorsFrom(r.error!);
    expect(errs.amount?.[0]).toContain("whole pounds");
    expect(errs.rate?.[0]).toContain("for example 9.5");
    expect(errs.termMonths?.[0]).toBe("Enter at least 1 month.");
    expect(errs.startOn?.[0]).toBe("Enter the start date.");
    expect(errs.title).toBeDefined();
    expect(errs.side?.[0]).toBe("Choose which side you are on.");
  });
  it("rejects pence and over-limit amounts", () => {
    expect(termsSchema.safeParse({ ...terms, amount: "25000.50" }).success).toBe(false);
    expect(termsSchema.safeParse({ ...terms, amount: "100000001" }).success).toBe(false);
    expect(termsSchema.safeParse({ ...terms, amount: "25,000.00" }).success).toBe(true);
    expect(termsSchema.safeParse({ ...terms, rate: "101" }).success).toBe(false);
  });
  it("accepts invite codes with any spacing or case", () => {
    const r = joinDealSchema.safeParse({ ...terms, code: "1a2b 3c4d-5e6f 7a8b" });
    expect(r.success && r.data.code).toBe("1A2B3C4D5E6F7A8B");
    expect(joinDealSchema.safeParse({ ...terms, code: "1234" }).success).toBe(false);
  });
  it("requires a note for anything except confirming", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    expect(milestoneEventSchema.safeParse({ milestoneId: id, kind: "confirm", note: "" }).success).toBe(true);
    const r = milestoneEventSchema.safeParse({ milestoneId: id, kind: "dispute", note: "  " });
    expect(r.success).toBe(false);
    expect(fieldErrorsFrom(r.error!).note?.[0]).toBe("Add a short note so the other side knows why.");
    expect(milestoneEventSchema.safeParse({ milestoneId: "nope", kind: "confirm" }).success).toBe(false);
  });
  it("limits messages to 2,000 characters", () => {
    expect(messageSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(messageSchema.safeParse({ body: "x".repeat(2001) }).success).toBe(false);
    expect(messageSchema.safeParse({ body: " Hello " }).success && messageSchema.parse({ body: " Hello " }).body).toBe("Hello");
  });
});

describe("emailListSchema", () => {
  it("needs an email, a side and consent", () => {
    expect(emailListSchema.safeParse({ email: " A@Example.test ", side: "lender", consent: "on" }).data).toEqual({ email: "a@example.test", side: "lender", consent: "on" });
    expect(emailListSchema.safeParse({ email: "a@example.test", side: "investor", consent: "on" }).success).toBe(false);
    expect(emailListSchema.safeParse({ email: "a@example.test", side: "lender" }).success).toBe(false);
    expect(emailListSchema.safeParse({ email: "=a@example.test", side: "lender", consent: "on" }).success).toBe(false);
  });
});

describe("loan start date", () => {
  const terms = { amount: "25000", rate: "9.5", termMonths: "12" };
  it.each(["1026-03-03", "1989-12-31", "2926-03-03"])("rejects a slip such as %s", (startOn) => {
    const r = termsSchema.safeParse({ ...terms, startOn });
    expect(!r.success && r.error.issues[0].message).toMatch(/^Check the year/);
  });
  it("accepts past loans and ones about to start", () => {
    const soon = new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
    for (const startOn of ["1998-06-01", "2024-02-29", soon]) expect(termsSchema.safeParse({ ...terms, startOn }).success).toBe(true);
  });
});
