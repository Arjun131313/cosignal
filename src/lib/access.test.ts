import { describe, expect, it } from "vitest";
import { aalRedirect, isProtectedPath, memberRedirect, nextFromReferer, safeNextPath, signInRedirect, updatePasswordVerifyPath } from "./access";

const base = { roles: [] as ("investor" | "operator" | "builder")[], staffRoles: [] as ("admin" | "reviewer" | "support")[], currentLevel: "aal1", nextLevel: "aal1" };

describe("aalRedirect", () => {
  it("lets investors without a factor through", () => {
    expect(aalRedirect({ ...base, path: "/app", roles: ["investor"] })).toBeNull();
  });
  it("sends operators without a factor to enrol", () => {
    expect(aalRedirect({ ...base, path: "/app/company", roles: ["operator"] })).toBe("/app/account/security?step=enrol&next=%2Fapp%2Fcompany");
  });
  it("asks anyone with an enrolled factor to verify it this session", () => {
    expect(aalRedirect({ ...base, path: "/app", roles: ["investor"], nextLevel: "aal2" })).toBe("/app/account/security?step=verify&next=%2Fapp");
  });
  it("requires aal2 for /admin", () => {
    expect(aalRedirect({ ...base, path: "/admin", roles: [] })).toBe("/app/account/security?step=enrol&next=%2Fadmin");
  });
  it("allows everything at aal2", () => {
    expect(aalRedirect({ ...base, path: "/admin", roles: ["operator"], currentLevel: "aal2", nextLevel: "aal2" })).toBeNull();
  });
  it("never blocks the security page itself", () => {
    expect(aalRedirect({ ...base, path: "/app/account/security", roles: ["operator"], nextLevel: "aal2" })).toBeNull();
  });
  it("treats an unknown level as not aal2", () => {
    expect(aalRedirect({ ...base, path: "/app", roles: ["operator"], currentLevel: null, nextLevel: null })).toMatch(/step=enrol/);
  });
});

describe("memberRedirect", () => {
  it("sends a suspended member to one page from everywhere", () => {
    for (const path of ["/app", "/app/account/security", "/app/account/data", "/admin", "/operators/x"]) {
      expect(memberRedirect({ ...base, path, roles: ["operator"], currentLevel: "aal2", nextLevel: "aal2", suspended: true })).toBe("/account-suspended");
    }
  });
  it("keeps non-staff out of /admin", () => {
    expect(memberRedirect({ ...base, path: "/admin", roles: ["investor"], currentLevel: "aal2", nextLevel: "aal2" })).toBe("/app");
  });
  it("lets staff with aal2 into /admin", () => {
    expect(memberRedirect({ ...base, path: "/admin", staffRoles: ["reviewer"], currentLevel: "aal2", nextLevel: "aal2" })).toBeNull();
  });
  it("sends staff without aal2 to enrol", () => {
    const support = { ...base, staffRoles: ["support" as const], currentLevel: "aal2", nextLevel: "aal2" };
    expect(memberRedirect({ ...support, path: "/admin/help" })).toBeNull();
    for (const path of ["/admin/applications", "/admin/members", "/admin/activity"]) expect(memberRedirect({ ...support, path })).toBe("/admin");
    expect(memberRedirect({ ...base, path: "/admin", staffRoles: ["admin"] })).toMatch(/^\/app\/account\/security\?step=enrol/);
  });
  it("sends staff (who hold no member roles) from member pages to /admin, after two-step sign-in", () => {
    expect(memberRedirect({ ...base, path: "/app", staffRoles: ["admin"] })).toMatch(/^\/app\/account\/security\?step=enrol&next=%2Fapp$/);
    expect(memberRedirect({ ...base, path: "/app", staffRoles: ["admin"], currentLevel: "aal2", nextLevel: "aal2" })).toBe("/admin");
    expect(memberRedirect({ ...base, path: "/app/account/security", staffRoles: ["admin"] })).toBeNull();
  });
  it("sends members without roles to onboarding", () => {
    expect(memberRedirect({ ...base, path: "/app/profile" })).toBe("/app/onboarding");
    expect(memberRedirect({ ...base, path: "/app/onboarding" })).toBeNull();
  });
});

describe("paths", () => {
  it("knows which paths are protected", () => {
    expect(isProtectedPath("/app")).toBe(true);
    expect(isProtectedPath("/app/company")).toBe(true);
    expect(isProtectedPath("/admin/x")).toBe(true);
    expect(isProtectedPath("/operators/abc")).toBe(true);
    expect(isProtectedPath("/for-operators")).toBe(false);
    expect(isProtectedPath("/for-lenders")).toBe(false);
    expect(isProtectedPath("/demo")).toBe(false);
    expect(isProtectedPath("/application")).toBe(false);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/sign-in")).toBe(false);
  });
  it("only accepts same-site next paths", () => {
    expect(safeNextPath("/app/company")).toBe("/app/company");
    expect(safeNextPath("https://evil.example")).toBe("/app");
    expect(safeNextPath("//evil.example")).toBe("/app");
    expect(safeNextPath("/\\evil.example")).toBe("/app");
    expect(safeNextPath("/\t/evil.example")).toBe("/app");
    expect(safeNextPath("/\n/evil.example")).toBe("/app");
    expect(safeNextPath("/app\\..\\x")).toBe("/app");
    expect(safeNextPath("/app/deals?tab=1#x")).toBe("/app/deals?tab=1#x");
    expect(safeNextPath(undefined)).toBe("/app");
  });
  it("builds the sign-in redirect", () => {
    expect(signInRedirect("/app/company", "?x=1")).toBe("/sign-in?next=%2Fapp%2Fcompany%3Fx%3D1");
  });
});

describe("nextFromReferer", () => {
  it("reads next from this site's sign-in page only", () => {
    expect(nextFromReferer("https://cosignal.test/sign-in?next=%2Fapp%2Ftrack-record", "cosignal.test")).toBe("/app/track-record");
    expect(nextFromReferer("https://evil.example/sign-in?next=%2Fapp", "cosignal.test")).toBeNull();
    expect(nextFromReferer("https://cosignal.test/other?next=%2Fapp", "cosignal.test")).toBeNull();
    expect(nextFromReferer("not a url", "cosignal.test")).toBeNull();
    expect(nextFromReferer(null, "cosignal.test")).toBeNull();
  });

  it("still goes through safeNextPath", () => {
    expect(safeNextPath(nextFromReferer("https://cosignal.test/sign-in?next=%2F%2Fevil.example", "cosignal.test"))).toBe("/app");
  });
});

describe("your data", () => {
  it("can be reached before choosing a role, but still needs two-step sign-in where that is required", () => {
    expect(memberRedirect({ ...base, path: "/app/account/data" })).toBeNull();
    expect(memberRedirect({ ...base, roles: ["operator"], path: "/app/account/data" })).toMatch(/step=enrol/);
    expect(memberRedirect({ ...base, staffRoles: ["admin"], currentLevel: "aal2", nextLevel: "aal2", path: "/app/account/data" })).toBe("/admin");
  });
});

describe("updatePasswordVerifyPath", () => {
  it("asks for the code, then returns to the new password page", () => {
    const url = new URL(updatePasswordVerifyPath(), "https://example.test");
    expect(url.pathname).toBe("/app/account/security");
    expect(safeNextPath(url.searchParams.get("next"))).toBe("/update-password");
  });
});
