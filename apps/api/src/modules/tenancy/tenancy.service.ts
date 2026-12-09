// ============================================================================
// FILE: /apps/api/src/modules/tenancy/tenancy.service.ts
// ============================================================================
// Organizations, businesses and members, with every action checked against
// the role rules (engine/roles.ts) and the plan's seat limit
// (plans/engine/entitlements.ts).
//
// Zero-trust: the acting user always comes from the authenticated request.
// A person who is not in an organization gets "not found", never "forbidden",
// so the existence of other customers' organizations is never revealed.
//
// Adoption strategy (stated so it is not forgotten): this module is purely
// ADDITIVE. The ~85 existing tables are still owned by a user, not a
// business, and are untouched. The plan is that each user gets a default
// organization and business, and modules then move from `ownerUserId` to
// `businessId` one at a time, each with its own migration and tests. Nothing
// is rewritten blind.
//
// Seats: until the plan tables exist the plan catalog below returns nothing,
// and the safe default is that an organization with no resolvable plan
// cannot add members. The owner's own membership is created with the
// organization and does not need a plan.
//
// Not built yet: ownership transfer; inviting someone who has no account (no
// email sender is wired); a cap on how many businesses a plan allows.

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { Organization } from './entities/organization.entity';
import { Business } from './entities/business.entity';
import { Membership } from './entities/membership.entity';
import { AddMemberDto, CreateBusinessDto, CreateOrganizationDto } from './dto/tenancy.dto';
import { OrgRole, Permission, can, canAssignRole, canManageMember, canRemoveMember, isOrgRole } from './engine/roles';
import { PlanDefinition, canAddMember } from '../plans/engine/entitlements';

// Anything that can turn a plan key into a plan definition. The real one
// will read the owner-edited plan tables; until then the default returns
// nothing.
export interface PlanCatalog {
  getPlan(planKey: string): Promise<PlanDefinition | null>;
}
export const PLAN_CATALOG = Symbol('PLAN_CATALOG');

@Injectable()
export class TenancyService {
  constructor(
    @InjectRepository(Organization) private readonly organizations: Repository<Organization>,
    @InjectRepository(Business) private readonly businesses: Repository<Business>,
    @InjectRepository(Membership) private readonly memberships: Repository<Membership>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(PLAN_CATALOG) private readonly planCatalog: PlanCatalog,
  ) {}

  // ─── Organizations ─────────────────────────────────────────────────────
  async createOrganization(userId: string, dto: CreateOrganizationDto): Promise<Organization> {
    const org = await this.organizations.save(
      this.organizations.create({ name: dto.name.trim(), ownerUserId: userId, planKey: null }),
    );
    await this.memberships.save(
      this.memberships.create({ organizationId: org.id, userId, role: 'owner' }),
    );
    return org;
  }

  async listMine(userId: string): Promise<Array<{ organization: Organization; role: string }>> {
    const mine = await this.memberships.find({ where: { userId } });
    const out: Array<{ organization: Organization; role: string }> = [];
    for (const membership of mine) {
      const organization = await this.organizations.findOne({ where: { id: membership.organizationId } });
      if (organization) out.push({ organization, role: membership.role });
    }
    return out;
  }

  // ─── Businesses ─────────────────────────────────────────────────────
  async createBusiness(userId: string, organizationId: string, dto: CreateBusinessDto): Promise<Business> {
    await this.requirePermission(userId, organizationId, 'business.create');
    if (dto.businessTypes.length === 0) {
      throw new BadRequestException('choose at least one business type (physical, digital or service)');
    }
    return this.businesses.save(
      this.businesses.create({
        organizationId,
        name: dto.name.trim(),
        businessTypes: dto.businessTypes,
        industry: dto.industry ?? null,
        country: dto.country ?? null,
        currency: dto.currency ?? null,
      }),
    );
  }

  async listBusinesses(userId: string, organizationId: string): Promise<Business[]> {
    await this.requirePermission(userId, organizationId, 'data.read');
    return this.businesses.find({ where: { organizationId } });
  }

  // ─── Members ───────────────────────────────────────────────────────
  async listMembers(userId: string, organizationId: string): Promise<Array<{ userId: string; role: string }>> {
    await this.requirePermission(userId, organizationId, 'data.read');
    const rows = await this.memberships.find({ where: { organizationId } });
    return rows.map((m) => ({ userId: m.userId, role: m.role }));
  }

  async addMemberByEmail(actorId: string, organizationId: string, dto: AddMemberDto): Promise<Membership> {
    const actor = await this.requirePermission(actorId, organizationId, 'members.manage');
    const assign = canAssignRole(actor.role as OrgRole, dto.role);
    if (!assign.ok) throw new ForbiddenException(assign.reason);

    const target = await this.users.findOne({ where: { email: dto.email.trim().toLowerCase() } });
    if (!target) {
      throw new NotFoundException('no account with that email yet; they need to sign up first');
    }
    const existing = await this.memberships.findOne({ where: { organizationId, userId: target.id } });
    if (existing) throw new ConflictException('that person is already a member');

    const org = await this.getOrganization(organizationId);
    const plan = org.planKey ? await this.planCatalog.getPlan(org.planKey) : null;
    const currentMembers = (await this.memberships.find({ where: { organizationId } })).length;
    const seat = canAddMember(plan, currentMembers);
    if (!seat.ok) {
      throw new ForbiddenException(
        plan ? seat.reason : 'this organization has no active plan that allows adding members',
      );
    }

    return this.memberships.save(
      this.memberships.create({ organizationId, userId: target.id, role: dto.role }),
    );
  }

  async changeRole(
    actorId: string,
    organizationId: string,
    targetUserId: string,
    newRole: OrgRole,
  ): Promise<Membership> {
    const actor = await this.requirePermission(actorId, organizationId, 'members.manage');
    if (actorId === targetUserId) {
      throw new ForbiddenException('you cannot change your own role');
    }
    const target = await this.requireMembership(targetUserId, organizationId);
    const manage = canManageMember(actor.role as OrgRole, target.role as OrgRole);
    if (!manage.ok) throw new ForbiddenException(manage.reason);
    const assign = canAssignRole(actor.role as OrgRole, newRole);
    if (!assign.ok) throw new ForbiddenException(assign.reason);
    target.role = newRole;
    return this.memberships.save(target);
  }

  async removeMember(actorId: string, organizationId: string, targetUserId: string): Promise<void> {
    const actor = await this.requireMembership(actorId, organizationId);
    const target = await this.requireMembership(targetUserId, organizationId);
    const verdict = canRemoveMember(actor.role as OrgRole, target.role as OrgRole, actorId === targetUserId);
    if (!verdict.ok) throw new ForbiddenException(verdict.reason);
    await this.memberships.remove(target);
  }

  // ─── Checks ───────────────────────────────────────────────────────
  // Other modules call this to learn what a person may do in an organization.
  async roleOf(userId: string, organizationId: string): Promise<OrgRole | null> {
    const membership = await this.memberships.findOne({ where: { organizationId, userId } });
    return membership && isOrgRole(membership.role) ? membership.role : null;
  }

  private async requireMembership(userId: string, organizationId: string): Promise<Membership> {
    const membership = await this.memberships.findOne({ where: { organizationId, userId } });
    if (!membership) throw new NotFoundException('organization not found');
    return membership;
  }

  private async requirePermission(
    userId: string,
    organizationId: string,
    permission: Permission,
  ): Promise<Membership> {
    const membership = await this.requireMembership(userId, organizationId);
    if (!can(membership.role as OrgRole, permission)) {
      throw new ForbiddenException('your role does not allow this');
    }
    return membership;
  }

  private async getOrganization(organizationId: string): Promise<Organization> {
    const org = await this.organizations.findOne({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('organization not found');
    return org;
  }
}
