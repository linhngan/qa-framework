import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { runIfEnv } from '../../env/runIfEnv';
import { CategoriesPage } from '../../pages/CategoriesPage';
import { baseURL } from '../support/env';

// Catalog: TC-UI-063 (vault/sources/test-catalog/blog-ui.md), guest and author parts. The admin part uses the
// adminPage fixture once a course admin identity exists (catalog Q8); until then it is a named gap, not a test.
// Identity is read with each context's own cookies (GET /api/auth/me through page.request). /categories is the
// verified protected page: an author sees the list; a guest is sent to /login (Week 2, TC-UI-064).

async function meOf(page: Page) {
  const res = await page.request.get('/api/auth/me');
  return { status: res.status(), user: res.ok() ? (await res.json()).user : null };
}

test.describe('Role browser sessions (dev)', () => {
  runIfEnv(test, ['dev']);

  test('TC-UI-063 guest and author browser sessions stay independent when one author context drops its session', async ({
    page,
    authedPage,
    authState,
    browser,
  }) => {
    // A second author context from the same worker login: it must not depend on the first one.
    const secondContext = await browser.newContext({ baseURL, storageState: authState.storageState });
    try {
      const secondPage = await secondContext.newPage();

      // Before: exact identities, and an unauthenticated guest.
      expect((await meOf(page)).status, 'guest is not signed in').toBe(401);
      for (const author of [authedPage, secondPage]) {
        const me = await meOf(author);
        expect(me.status).toBe(200);
        expect(me.user).toMatchObject({ id: authState.userId, email: authState.email });
      }
      const guestCategories = new CategoriesPage(page);
      await guestCategories.open();
      await expect(page).toHaveURL(/\/login/);
      const firstCategories = new CategoriesPage(authedPage);
      await firstCategories.open();
      await expect(firstCategories.list).toBeVisible();

      // Change one context only: the first author context drops its session cookies (local, no server request).
      await test.step('Clear the session cookies of the first author context', () =>
        authedPage.context().clearCookies());

      // After: the changed context is signed out; the guest and the second author are unchanged.
      expect((await meOf(authedPage)).status, 'the changed context is signed out').toBe(401);
      await firstCategories.open();
      await expect(authedPage).toHaveURL(/\/login/);

      expect((await meOf(page)).status, 'guest is still not signed in').toBe(401);
      await guestCategories.open();
      await expect(page).toHaveURL(/\/login/);

      const second = await meOf(secondPage);
      expect(second.status, 'the second author context keeps its session').toBe(200);
      expect(second.user).toMatchObject({ id: authState.userId, email: authState.email });
      const secondCategories = new CategoriesPage(secondPage);
      await secondCategories.open();
      await expect(secondCategories.list).toBeVisible();
    } finally {
      await secondContext.close();
    }
  });
});
