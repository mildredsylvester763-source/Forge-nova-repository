import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fakeRepo } from '../../common/testing/fake-repository';
import { User, UserStatus } from '../auth/entities/user.entity';
import { PlatformAdminGuard } from './platform-admin.guard';

function build(env: string | undefined, users: Array<Partial<User>>) {
  const repo = fakeRepo<User>();
  users.forEach((u) => repo.rows.push(u as User));
  const config = { get: (key: string) => (key === 'PLATFORM_ADMIN_EMAILS' ? env : undefined) } as unknown as ConfigService;
  const guard = new PlatformAdminGuard(config, repo.repo);
  const context = (user?: { id: string }) =>
    ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as unknown as ExecutionContext;
  return { guard, context };
}

const admin = { id: 'a1', email: 'boss@example.com', emailVerified: true, status: UserStatus.ACTIVE };

describe('PlatformAdminGuard', () => {
  it('lets a verified, active user whose email is on the list through', async () => {
    const { guard, context } = build('boss@example.com', [admin]);
    await expect(guard.canActivate(context({ id: 'a1' }))).resolves.toBe(true);
  });

  it('matches the list case-insensitively and ignores spaces', async () => {
    const { guard, context } = build(' other@x.com , BOSS@Example.com ', [admin]);
    await expect(guard.canActivate(context({ id: 'a1' }))).resolves.toBe(true);
  });

  it('makes nobody an admin when the setting is missing or empty', async () => {
    for (const env of [undefined, '', '  ,  ']) {
      const { guard, context } = build(env, [admin]);
      await expect(guard.canActivate(context({ id: 'a1' }))).rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('refuses a user who is not on the list', async () => {
    const { guard, context } = build('boss@example.com', [{ ...admin, id: 'u2', email: 'x@example.com' }]);
    await expect(guard.canActivate(context({ id: 'u2' }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses an unverified email, so nobody can claim an admin address by registering first', async () => {
    const { guard, context } = build('boss@example.com', [{ ...admin, emailVerified: false }]);
    await expect(guard.canActivate(context({ id: 'a1' }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a suspended or deleted account', async () => {
    for (const status of [UserStatus.SUSPENDED, UserStatus.DELETED, UserStatus.PENDING_VERIFICATION]) {
      const { guard, context } = build('boss@example.com', [{ ...admin, status }]);
      await expect(guard.canActivate(context({ id: 'a1' }))).rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('refuses a request with no signed-in user and a user missing from the database', async () => {
    const { guard, context } = build('boss@example.com', [admin]);
    await expect(guard.canActivate(context(undefined))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(context({ id: 'ghost' }))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
