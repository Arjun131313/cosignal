import type { MemberRole, StaffRole } from "./database.types";

export const MEMBER_ROLES: readonly MemberRole[] = ["investor", "operator", "builder"] as const;
export const STAFF_ROLES: readonly StaffRole[] = ["admin", "reviewer", "support"] as const;

export const ROLE_LABELS: Record<MemberRole, { label: string; description: string }> = {
  investor: {
    label: "Investor",
    description: "You lend privately to property operators and want a shared record of each loan.",
  },
  operator: {
    label: "Operator",
    description: "You run property projects and borrow privately. Two-step sign-in is required.",
  },
  builder: {
    label: "Builder",
    description: "You carry out works on projects. There is nothing for builders to do here yet.",
  },
};

export const ACTIVE_ROLE_COOKIE = "cosignal_active_role";

export function isMemberRole(value: unknown): value is MemberRole {
  return typeof value === "string" && (MEMBER_ROLES as readonly string[]).includes(value);
}

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

/** Removes unknown values and duplicates, and returns roles in a stable order. */
export function normaliseRoles(values: readonly unknown[]): MemberRole[] {
  const set = new Set(values.filter(isMemberRole));
  return MEMBER_ROLES.filter((r) => set.has(r));
}

/** Rows to add and remove to move from the current roles to the chosen roles. */
export function diffRoles(current: readonly MemberRole[], chosen: readonly MemberRole[]) {
  const cur = new Set(current);
  const next = new Set(chosen);
  return {
    add: MEMBER_ROLES.filter((r) => next.has(r) && !cur.has(r)),
    remove: MEMBER_ROLES.filter((r) => cur.has(r) && !next.has(r)),
  };
}

/**
 * An operator with loan records keeps the operator role: dropping it would take
 * their profile and track record, late loans and disputes included, out of sight.
 */
export function keepsOperatorRole(remove: readonly MemberRole[], operatorLoans: number): boolean {
  return remove.includes("operator") && operatorLoans > 0;
}

/** The role the header is showing. Falls back to the first role the member holds. */
export function resolveActiveRole(roles: readonly MemberRole[], preferred: string | undefined | null): MemberRole | null {
  if (roles.length === 0) return null;
  if (preferred && isMemberRole(preferred) && roles.includes(preferred)) return preferred;
  return roles[0];
}

/** Operators must use two-step sign-in. Investors and builders may opt in. */
export function rolesRequireAal2(roles: readonly MemberRole[]): boolean {
  return roles.includes("operator");
}
