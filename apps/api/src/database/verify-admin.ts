// ============================================================================
// FILE: /apps/api/src/database/verify-admin.ts
// ============================================================================
// Marks one account's email as verified and the account active, so it can be
// used as the platform admin while no email sender exists:
//
//     npm run build && npm run admin:verify -- you@example.com
//
// The email is typed at run time and never written into the repository. Only
// someone who already holds the database URL can run this. Sign up FIRST,
// with your own password, then run it: that way you know the account is
// yours. Admin rights also need the email in PLATFORM_ADMIN_EMAILS.

import dataSource from './data-source';
import { User, UserStatus } from '../modules/auth/entities/user.entity';

async function main(): Promise<void> {
  const email = (process.argv[2] ?? '').trim().toLowerCase();
  if (!email.includes('@')) {
    throw new Error('usage: npm run admin:verify -- you@example.com');
  }
  await dataSource.initialize();
  try {
    const users = dataSource.getRepository(User);
    const user = await users.findOne({ where: { email } });
    if (!user) throw new Error('no account with that email; sign up first');
    user.emailVerified = true;
    user.status = UserStatus.ACTIVE;
    await users.save(user);
    console.log('admin:verify: account verified and active. Add the email to PLATFORM_ADMIN_EMAILS.');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error('admin:verify failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
