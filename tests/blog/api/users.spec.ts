import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { AUTHOR } from '../../support/users';
import { guestContext, sessionFor, type Session } from '../../support/api';

// Catalog: TC-API-060 and TC-API-063 (SCRUM-148, SCRUM-151). Reads only.
// Admin parts (200 on the list; the list half of 063) wait for a course admin identity (Q8).
test.describe('Users API (dev)', () => {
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

  test('TC-API-060 user list refuses a guest with 401 and an author with 403', async () => {
    const asGuest = await guest.get('/api/users');
    expect(asGuest.status()).toBe(401);
    expect((await asGuest.json()).error).toBe('unauthorized');

    const asAuthor = await author.ctx.get('/api/users');
    expect(asAuthor.status()).toBe(403);
    expect((await asAuthor.json()).error).toBe('forbidden');
  });

  test('TC-API-063 a public user profile never includes password_hash', async () => {
    const res = await guest.get(`/api/users/${author.userId}`);
    expect(res.status()).toBe(200);
    expect(await res.text()).not.toContain('password_hash');
  });
});
