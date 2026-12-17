import { describe, expect, it } from "vitest";
import { companyNumberSchema, newPasswordSchema, normaliseCompanyNumber, profileSchema, rolesSchema, signInSchema, signUpSchema, totpCodeSchema } from "./validation";

const good = { fullName: "Alex Tester", email: "Alex@Example.com ", password: "long enough 123", terms: "on" };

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
