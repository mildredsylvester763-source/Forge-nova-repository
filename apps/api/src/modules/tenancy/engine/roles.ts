// ============================================================================
// FILE: /apps/api/src/modules/tenancy/engine/roles.ts
// ============================================================================
// Who may do what inside an organization (FEAT-127, with the owner/admin/
// staff permissions of the original spec). Pure: no DB, no clock.
//
// This is SECURITY policy, not pricing, so it is fixed here with reasons
// rather than left as data. Roles are per organization and are separate from
// the account-level `role` already on the user record.
//
// Policy (every choice has a written reason):
//   - Least privilege by default: a role gets only what its job needs.
//     Viewers read, staff read and write operational data, accountants read
//     and write finance, admins run people and businesses, the owner alone
//     controls the organization itself and billing.
//   - Staff cannot see finances by default. Operational staff seeing payroll
//     and margins is something an owner grants deliberately by giving the
//     accountant or admin role, not something that happens by accident.
//   - You can only manage someone who ranks strictly BELOW you. So an admin
//     can manage staff, accountants and viewers but not another admin and
//     never the owner, and the owner can manage everyone else. This stops an
//     admin demoting or removing their peers or taking over.
//   - Nobody can be made owner through role changes. There is exactly one
//     owner per organization, and handing ownership over is a separate,
//     deliberate act that is not built yet; until then the owner cannot be
//     removed or leave.
//   - Accountant and staff are peers (same rank): neither manages the other.

export type OrgRole = 'owner' | 'admin' | 'staff' | 'accountant' | 'viewer';

export type Permission =
  | 'org.manage'
  | 'billing.manage'
  | 'members.manage'
  | 'business.create'
  | 'business.edit'
  | 'data.read'
  | 'data.write'
  | 'finance.read'
  | 'finance.write'
  | 'agent.approve';

export type RoleVerdict = { ok: true } | { ok: false; reason: string };

export const ORG_ROLES: OrgRole[] = ['owner', 'admin', 'staff', 'accountant', 'viewer'];

// Roles that can be given to someone. Owner is deliberately absent.
export const ASSIGNABLE_ROLES: OrgRole[] = ['admin', 'staff', 'accountant', 'viewer'];

const RANK: Record<OrgRole, number> = { owner: 4, admin: 3, staff: 2, accountant: 2, viewer: 1 };

const PERMISSIONS: Record<OrgRole, Permission[]> = {
  owner: [
    'org.manage', 'billing.manage', 'members.manage', 'business.create', 'business.edit',
    'data.read', 'data.write', 'finance.read', 'finance.write', 'agent.approve',
  ],
  admin: [
    'members.manage', 'business.create', 'business.edit',
    'data.read', 'data.write', 'finance.read', 'finance.write', 'agent.approve',
  ],
  staff: ['data.read', 'data.write'],
  accountant: ['data.read', 'finance.read', 'finance.write'],
  viewer: ['data.read'],
};

export function isOrgRole(value: unknown): value is OrgRole {
  return typeof value === 'string' && (ORG_ROLES as string[]).includes(value);
}

export function can(role: OrgRole | null | undefined, permission: Permission): boolean {
  if (!role || !isOrgRole(role)) return false;
  return PERMISSIONS[role].includes(permission);
}

export function canAssignRole(actorRole: OrgRole, newRole: OrgRole): RoleVerdict {
  if (!can(actorRole, 'members.manage')) {
    return { ok: false, reason: 'your role cannot manage members' };
  }
  if (!ASSIGNABLE_ROLES.includes(newRole)) {
    return { ok: false, reason: 'that role cannot be assigned' };
  }
  if (RANK[actorRole] <= RANK[newRole]) {
    return { ok: false, reason: 'you can only give roles below your own' };
  }
  return { ok: true };
}

export function canManageMember(actorRole: OrgRole, targetRole: OrgRole): RoleVerdict {
  if (!can(actorRole, 'members.manage')) {
    return { ok: false, reason: 'your role cannot manage members' };
  }
  if (targetRole === 'owner') {
    return { ok: false, reason: 'the owner cannot be changed or removed by anyone else' };
  }
  if (RANK[actorRole] <= RANK[targetRole]) {
    return { ok: false, reason: 'you can only manage people whose role is below yours' };
  }
  return { ok: true };
}

export function canRemoveMember(actorRole: OrgRole, targetRole: OrgRole, isSelf: boolean): RoleVerdict {
  if (isSelf) {
    if (targetRole === 'owner') {
      return { ok: false, reason: 'the owner cannot leave; ownership transfer is not available yet' };
    }
    return { ok: true };
  }
  return canManageMember(actorRole, targetRole);
}
