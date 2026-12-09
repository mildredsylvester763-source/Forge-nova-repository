// ============================================================================
// FILE: /apps/api/src/modules/plans/platform-admin.guard.ts
// ============================================================================
// Only the platform owner (you) may edit plans or put a customer on one. The
// admin list is the PLATFORM_ADMIN_EMAILS environment variable, a comma
// separated list of emails.
//
// Policy (every choice has a written reason):
//   - Nothing set means NOBODY is an admin. A missing setting must never
//     become "everyone".
//   - The account must have a VERIFIED email and be active. Otherwise anyone
//     could register an admin's email address before the admin does and
//     inherit the powers.
//   - The check reads the user from the database each time rather than
//     trusting anything in the request, so removing someone from the list or
//     suspending them takes effect immediately.

import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserStatus } from '../auth/entities/user.entity';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId: string | undefined = request.user?.id;
    if (!userId) throw new ForbiddenException('platform admin only');

    const allowed = (this.config.get<string>('PLATFORM_ADMIN_EMAILS') ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.length === 0) throw new ForbiddenException('platform admin only');

    const user = await this.users.findOne({ where: { id: userId } });
    const email = user?.email?.toLowerCase();
    if (!user || !email || !user.emailVerified || user.status !== UserStatus.ACTIVE || !allowed.includes(email)) {
      throw new ForbiddenException('platform admin only');
    }
    return true;
  }
}
