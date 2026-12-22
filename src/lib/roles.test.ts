import { describe, expect, it } from "vitest";
import { diffRoles, isMemberRole, keepsOperatorRole, normaliseRoles, resolveActiveRole, rolesRequireAal2 } from "./roles";

describe("role helpers", () => {
  it("recognises member roles only", () => {
    expect(isMemberRole("builder")).toBe(true);
    expect(isMemberRole("admin")).toBe(false);
    expect(isMemberRole(undefined)).toBe(false);
  });
  it("normalises order, duplicates and unknown values", () => {
    expect(normaliseRoles(["operator", "investor", "operator", "admin", 3])).toEqual(["investor", "operator"]);
  });
  it("works out what to add and remove", () => {
    expect(diffRoles(["investor"], ["operator", "builder"])).toEqual({ add: ["operator", "builder"], remove: ["investor"] });
    expect(diffRoles(["investor"], ["investor"])).toEqual({ add: [], remove: [] });
  });
  it("chooses the active role from the cookie only if the member holds it", () => {
    expect(resolveActiveRole(["investor", "operator"], "operator")).toBe("operator");
    expect(resolveActiveRole(["investor"], "operator")).toBe("investor");
    expect(resolveActiveRole(["investor"], "nonsense")).toBe("investor");
    expect(resolveActiveRole([], "investor")).toBeNull();
  });
  it("requires two-step sign-in for operators only", () => {
    expect(rolesRequireAal2(["operator"])).toBe(true);
    expect(rolesRequireAal2(["investor", "builder"])).toBe(false);
  });
});

describe("keepsOperatorRole", () => {
  it("holds on to the operator role once there are loans to show", () => {
    expect(keepsOperatorRole(["operator"], 1)).toBe(true);
    expect(keepsOperatorRole(["operator"], 0)).toBe(false);
    expect(keepsOperatorRole(["investor"], 3)).toBe(false);
  });
});
