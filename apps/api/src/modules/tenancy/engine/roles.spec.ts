import {
  ASSIGNABLE_ROLES,
  ORG_ROLES,
  OrgRole,
  can,
  canAssignRole,
  canManageMember,
  canRemoveMember,
  isOrgRole,
} from './roles';

describe('can - the permission matrix', () => {
  it('the owner can do everything', () => {
    for (const p of ['org.manage', 'billing.manage', 'members.manage', 'finance.write', 'agent.approve'] as const) {
      expect(can('owner', p)).toBe(true);
    }
  });

  it('only the owner controls the organization itself and billing', () => {
    for (const role of ['admin', 'staff', 'accountant', 'viewer'] as OrgRole[]) {
      expect(can(role, 'org.manage')).toBe(false);
      expect(can(role, 'billing.manage')).toBe(false);
    }
  });

  it('admins run people and businesses and approve agent actions', () => {
    expect(can('admin', 'members.manage')).toBe(true);
    expect(can('admin', 'business.create')).toBe(true);
    expect(can('admin', 'agent.approve')).toBe(true);
  });

  it('staff read and write operational data but cannot see finances', () => {
    expect(can('staff', 'data.read')).toBe(true);
    expect(can('staff', 'data.write')).toBe(true);
    expect(can('staff', 'finance.read')).toBe(false);
    expect(can('staff', 'finance.write')).toBe(false);
  });

  it('accountants handle finance but cannot change operational data or approve agents', () => {
    expect(can('accountant', 'finance.read')).toBe(true);
    expect(can('accountant', 'finance.write')).toBe(true);
    expect(can('accountant', 'data.write')).toBe(false);
    expect(can('accountant', 'agent.approve')).toBe(false);
  });

  it('viewers can only read', () => {
    expect(can('viewer', 'data.read')).toBe(true);
    for (const p of ['data.write', 'finance.read', 'members.manage', 'business.create'] as const) {
      expect(can('viewer', p)).toBe(false);
    }
  });

  it('an unknown or missing role can do nothing', () => {
    expect(can(null, 'data.read')).toBe(false);
    expect(can(undefined, 'data.read')).toBe(false);
    expect(can('superuser' as any, 'data.read')).toBe(false);
  });
});

describe('canAssignRole', () => {
  it('the owner can give any assignable role', () => {
    for (const role of ASSIGNABLE_ROLES) {
      expect(canAssignRole('owner', role).ok).toBe(true);
    }
  });

  it('an admin can give staff, accountant and viewer but not admin', () => {
    expect(canAssignRole('admin', 'staff').ok).toBe(true);
    expect(canAssignRole('admin', 'accountant').ok).toBe(true);
    expect(canAssignRole('admin', 'viewer').ok).toBe(true);
    const r = canAssignRole('admin', 'admin');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('below your own');
  });

  it('nobody can assign owner', () => {
    expect(canAssignRole('owner', 'owner').ok).toBe(false);
    expect(canAssignRole('admin', 'owner').ok).toBe(false);
  });

  it('roles without member management cannot assign anything', () => {
    for (const role of ['staff', 'accountant', 'viewer'] as OrgRole[]) {
      expect(canAssignRole(role, 'viewer').ok).toBe(false);
    }
  });
});

describe('canManageMember', () => {
  it('the owner can manage everyone below, never another owner', () => {
    for (const target of ['admin', 'staff', 'accountant', 'viewer'] as OrgRole[]) {
      expect(canManageMember('owner', target).ok).toBe(true);
    }
    expect(canManageMember('owner', 'owner').ok).toBe(false);
  });

  it('an admin manages staff, accountants and viewers but not peers or the owner', () => {
    expect(canManageMember('admin', 'staff').ok).toBe(true);
    expect(canManageMember('admin', 'admin').ok).toBe(false);
    const r = canManageMember('admin', 'owner');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('owner');
  });

  it('staff and accountant cannot manage each other or anyone', () => {
    expect(canManageMember('staff', 'viewer').ok).toBe(false);
    expect(canManageMember('accountant', 'staff').ok).toBe(false);
  });
});

describe('canRemoveMember', () => {
  it('anyone except the owner may leave on their own', () => {
    for (const role of ['admin', 'staff', 'accountant', 'viewer'] as OrgRole[]) {
      expect(canRemoveMember(role, role, true).ok).toBe(true);
    }
  });

  it('the owner cannot leave while ownership transfer does not exist', () => {
    const r = canRemoveMember('owner', 'owner', true);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('transfer');
  });

  it('removing someone else follows the same rank rule as managing them', () => {
    expect(canRemoveMember('admin', 'staff', false).ok).toBe(true);
    expect(canRemoveMember('admin', 'admin', false).ok).toBe(false);
    expect(canRemoveMember('viewer', 'staff', false).ok).toBe(false);
  });
});

describe('role helpers', () => {
  it('isOrgRole accepts exactly the five roles', () => {
    for (const role of ORG_ROLES) expect(isOrgRole(role)).toBe(true);
    expect(isOrgRole('editor')).toBe(false);
    expect(isOrgRole(undefined)).toBe(false);
  });

  it('owner is never in the assignable list', () => {
    expect(ASSIGNABLE_ROLES).not.toContain('owner');
  });
});
