import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { envGuard } from '../../../env/envGuard';
import { AUTHOR } from '../../support/users';
import { guestContext, logout, sessionFor, type Session } from '../../support/api';

// Catalog: TC-API-073. Guest and author parts only; the admin part waits for a course admin identity (Q8).
// Logout does not revoke the token (observed 2026-12-19, Q11), so separation comes from separate contexts;
// the logout step checks only that the guest stays signed out.
test.describe('API sessions (dev)', () => {
  runIfEnv(test, ['dev']);

  let guest: APIRequestContext;
  let author: Session;

  test.beforeEach(async () => {
    guest = await guestContext();
    author = await sessionFor(AUTHOR);
  });

  test.afterEach(async () => {
    await author.ctx.dispose();
    await guest.dispose();
  });

  test('TC-API-073 guest and author API sessions stay independent, including after an author logs out', async ({}, testInfo) => {
    const asAuthor = await author.ctx.get('/api/auth/me');
    expect(asAuthor.status()).toBe(200);
    expect((await asAuthor.json()).user.id).toBe(author.userId);

    const asGuest = await guest.get('/api/auth/me');
    expect(asGuest.status()).toBe(401);
    expect((await guest.storageState()).cookies).toEqual([]);

    // A second AUTHOR context logs out. Whether logout should end its own or other sessions is open (Q11),
    // so those statuses are recorded as observations, not asserted. The guest must stay signed out.
    const second = await sessionFor(AUTHOR);
    try {
      const out = await test.step('Log out a second AUTHOR session', () => envGuard(() => logout(second.ctx)));

      expect(out.ok(), `logout status ${out.status()}`).toBe(true);

      const guestAfter = await guest.get('/api/auth/me');
      expect(guestAfter.status(), 'the guest stays signed out after an author logout').toBe(401);
      expect((await guest.storageState()).cookies).toEqual([]);

      const firstAfter = (await author.ctx.get('/api/auth/me')).status();
      const secondAfter = (await second.ctx.get('/api/auth/me')).status();
      testInfo.annotations.push({
        type: 'observation (Q11)',
        description: `after the second context logged out: /me first author context ${firstAfter}, logged-out context ${secondAfter}`,
      });
    } finally {
      await second.ctx.dispose();
    }
  });
});
