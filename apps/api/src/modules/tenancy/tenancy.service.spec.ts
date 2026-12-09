import { ConflictException, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { fakeRepo } from '../../common/testing/fake-repository';
import { User } from '../auth/entities/user.entity';
import { Business } from './entities/business.entity';
import { Membership } from './entities/membership.entity';
import { Organization } from './entities/organization.entity';
import { TenancyService } from './tenancy.service';
import { PlanDefinition } from '../plans/engine/entitlements';

// Invented fixtures: not the real plans.
const studio: PlanDefinition = { key: 'studio-test', name: 'Test Studio', seats: 3, features: [], quotas: {} };
const solo: PlanDefinition = { key: 'solo-test', name: 'Test Solo', seats: 1, features: [], quotas: {} };

function build(plan: PlanDefinition | null = null) {
  const orgs = fakeRepo<Organization>();
  const businesses = fakeRepo<Business>();
  const memberships = fakeRepo<Membership>();
  const users = fakeRepo<User>();
  (memberships.repo as any).remove = jest.fn(async (entity: Membership) => {
    const index = memberships.rows.indexOf(entity);
    if (index >= 0) memberships.rows.splice(index, 1);
    return entity;
  });
  const catalog = { getPlan: jest.fn(async () => plan) };
  const service = new TenancyService(orgs.repo, businesses.repo, memberships.repo, users.repo, catalog);
  const addUser = (id: string, email: string) => users.rows.push({ id, email } as User);
  const assignPlan = (orgId: string, planKey: string) => {
    const row = orgs.rows.find((o) => o.id === orgId);
    if (row) row.planKey = planKey;
  };
  return { service, orgs, businesses, memberships, users, addUser, assignPlan, catalog };
}

// An organization owned by "owner" on a plan, with extra people already in it.
async function team(plan: PlanDefinition, people: Array<[string, string, 'admin' | 'staff' | 'accountant' | 'viewer']>) {
  const ctx = build(plan);
  const org = await ctx.service.createOrganization('owner', { name: 'Acme Group' });
  ctx.assignPlan(org.id, plan.key);
  for (const [id, email, role] of people) {
    ctx.addUser(id, email);
    await ctx.service.addMemberByEmail('owner', org.id, { email, role });
  }
  return { ...ctx, orgId: org.id };
}

const biz = (over: Partial<{ name: string; businessTypes: string[] }> = {}) => ({
  name: 'Corner Bakery',
  businessTypes: ['physical'],
  ...over,
});

describe('TenancyService - organizations', () => {
  it('creates an organization with the creator as its owner and no plan yet', async () => {
    const { service, orgs, memberships } = build();
    const org = await service.createOrganization('u1', { name: '  Acme  ' });
    expect(org.name).toBe('Acme');
    expect(org.planKey).toBeNull();
    expect(orgs.rows).toHaveLength(1);
    expect(memberships.rows[0]).toMatchObject({ organizationId: org.id, userId: 'u1', role: 'owner' });
  });

  it('lists only the organizations a person belongs to, with their role', async () => {
    const { service } = build();
    await service.createOrganization('u1', { name: 'Mine' });
    await service.createOrganization('u2', { name: 'Theirs' });
    const mine = await service.listMine('u1');
    expect(mine).toHaveLength(1);
    expect(mine[0].organization.name).toBe('Mine');
    expect(mine[0].role).toBe('owner');
  });
});

describe('TenancyService - businesses', () => {
  it('lets an owner create a business with a profile', async () => {
    const { service } = build();
    const org = await service.createOrganization('owner', { name: 'Acme' });
    const b = await service.createBusiness('owner', org.id, { ...biz(), industry: 'bakery', country: 'NG', currency: 'NGN' });
    expect(b).toMatchObject({ organizationId: org.id, industry: 'bakery', country: 'NG', currency: 'NGN' });
    expect(b.businessTypes).toEqual(['physical']);
  });

  it('refuses a business with no type chosen', async () => {
    const { service } = build();
    const org = await service.createOrganization('owner', { name: 'Acme' });
    await expect(service.createBusiness('owner', org.id, biz({ businessTypes: [] }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('never reveals an organization to someone who is not in it', async () => {
    const { service } = build();
    const org = await service.createOrganization('owner', { name: 'Acme' });
    await expect(service.listBusinesses('stranger', org.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.createBusiness('stranger', org.id, biz())).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lets a viewer read but not create', async () => {
    const t = await team(studio, [['v1', 'v@x.com', 'viewer']]);
    await t.service.createBusiness('owner', t.orgId, biz());
    expect(await t.service.listBusinesses('v1', t.orgId)).toHaveLength(1);
    await expect(t.service.createBusiness('v1', t.orgId, biz())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lets an admin create a business', async () => {
    const t = await team(studio, [['a1', 'a@x.com', 'admin']]);
    await expect(t.service.createBusiness('a1', t.orgId, biz())).resolves.toBeDefined();
  });
});

describe('TenancyService - adding members and the plan seat limit', () => {
  it('refuses to add anyone while the organization has no plan', async () => {
    const ctx = build();
    const org = await ctx.service.createOrganization('owner', { name: 'Acme' });
    ctx.addUser('u2', 'b@x.com');
    await expect(
      ctx.service.addMemberByEmail('owner', org.id, { email: 'b@x.com', role: 'staff' }),
    ).rejects.toThrow('no active plan');
  });

  it('a three-person plan allows exactly three people including the owner', async () => {
    const t = await team(studio, [
      ['u2', 'b@x.com', 'staff'],
      ['u3', 'c@x.com', 'viewer'],
    ]);
    t.addUser('u4', 'd@x.com');
    const attempt = t.service.addMemberByEmail('owner', t.orgId, { email: 'd@x.com', role: 'staff' });
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(attempt).rejects.toThrow('3 people');
  });

  it('a one-person plan cannot add a second person', async () => {
    const ctx = build(solo);
    const org = await ctx.service.createOrganization('owner', { name: 'Solo Co' });
    ctx.assignPlan(org.id, solo.key);
    ctx.addUser('u2', 'b@x.com');
    await expect(
      ctx.service.addMemberByEmail('owner', org.id, { email: 'b@x.com', role: 'staff' }),
    ).rejects.toThrow('1 person');
  });

  it('matches the email case-insensitively and tells the actor when no account exists', async () => {
    const t = await team(studio, []);
    t.addUser('u2', 'person@x.com');
    await expect(
      t.service.addMemberByEmail('owner', t.orgId, { email: 'PERSON@X.COM', role: 'staff' }),
    ).resolves.toMatchObject({ userId: 'u2', role: 'staff' });
    await expect(
      t.service.addMemberByEmail('owner', t.orgId, { email: 'nobody@x.com', role: 'staff' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a duplicate member', async () => {
    const t = await team(studio, [['u2', 'b@x.com', 'staff']]);
    await expect(
      t.service.addMemberByEmail('owner', t.orgId, { email: 'b@x.com', role: 'viewer' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('stops an admin adding another admin, and stops non-managers adding anyone', async () => {
    const t = await team(studio, [
      ['a1', 'a@x.com', 'admin'],
      ['s1', 's@x.com', 'staff'],
    ]);
    t.addUser('u9', 'z@x.com');
    await expect(
      t.service.addMemberByEmail('a1', t.orgId, { email: 'z@x.com', role: 'admin' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      t.service.addMemberByEmail('s1', t.orgId, { email: 'z@x.com', role: 'viewer' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('TenancyService - changing roles', () => {
  it('lets the owner change a role, and refuses changing your own', async () => {
    const t = await team(studio, [['s1', 's@x.com', 'staff']]);
    const changed = await t.service.changeRole('owner', t.orgId, 's1', 'accountant');
    expect(changed.role).toBe('accountant');
    await expect(t.service.changeRole('owner', t.orgId, 'owner', 'admin')).rejects.toThrow('own role');
  });

  it('stops an admin changing another admin or the owner', async () => {
    const t = await team(studio, [
      ['a1', 'a@x.com', 'admin'],
      ['a2', 'a2@x.com', 'admin'],
    ]);
    await expect(t.service.changeRole('a1', t.orgId, 'a2', 'viewer')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(t.service.changeRole('a1', t.orgId, 'owner', 'viewer')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('stops an admin promoting someone to admin', async () => {
    const t = await team(studio, [
      ['a1', 'a@x.com', 'admin'],
      ['s1', 's@x.com', 'staff'],
    ]);
    await expect(t.service.changeRole('a1', t.orgId, 's1', 'admin')).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('TenancyService - removing members', () => {
  it('lets an admin remove staff', async () => {
    const t = await team(studio, [
      ['a1', 'a@x.com', 'admin'],
      ['s1', 's@x.com', 'staff'],
    ]);
    await t.service.removeMember('a1', t.orgId, 's1');
    expect(await t.service.roleOf('s1', t.orgId)).toBeNull();
  });

  it('lets someone leave on their own', async () => {
    const t = await team(studio, [['s1', 's@x.com', 'staff']]);
    await t.service.removeMember('s1', t.orgId, 's1');
    expect(await t.service.roleOf('s1', t.orgId)).toBeNull();
  });

  it('never lets the owner be removed or leave', async () => {
    const t = await team(studio, [['a1', 'a@x.com', 'admin']]);
    await expect(t.service.removeMember('a1', t.orgId, 'owner')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(t.service.removeMember('owner', t.orgId, 'owner')).rejects.toThrow('cannot leave');
    expect(await t.service.roleOf('owner', t.orgId)).toBe('owner');
  });

  it('answers not-found for someone who is not a member', async () => {
    const t = await team(studio, []);
    await expect(t.service.removeMember('owner', t.orgId, 'ghost')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TenancyService - roleOf', () => {
  it('reports a person\'s role, or null when they are not in the organization', async () => {
    const t = await team(studio, [['v1', 'v@x.com', 'viewer']]);
    expect(await t.service.roleOf('v1', t.orgId)).toBe('viewer');
    expect(await t.service.roleOf('stranger', t.orgId)).toBeNull();
  });
});
