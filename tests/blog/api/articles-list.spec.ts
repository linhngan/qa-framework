import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { envGuard } from '../../../env/envGuard';
import { AUTHOR } from '../../support/users';
import {
  OwnedRecords,
  categoriesOf,
  createArticle,
  guestContext,
  itemsOf,
  listArticles,
  listCategories,
  sessionFor,
  timed,
  uniqueName,
  type Article,
  type Session,
} from '../../support/api';

// Catalog: vault/sources/test-catalog/blog-api.md, "Listing and drafts" and "Filtering, pagination and delay".
// Query cases search only for this test's own qa-auto records, never for shared counts (P8).

test.describe('Article list API, reads (dev)', () => {
  runIfEnv(test, ['dev']);

  let guest: APIRequestContext;

  test.beforeEach(async () => {
    guest = await guestContext();
  });

  test.afterEach(async () => {
    await guest.dispose();
  });

  test('TC-API-020 guest article list holds only published articles', async () => {
    const res = await listArticles(guest);
    expect(res.status()).toBe(200);
    const items = itemsOf<Article>(await res.json());
    expect(items.length).toBeGreaterThan(0);
    expect(items.filter((a) => a.status !== 'published')).toEqual([]);
  });

  test('TC-API-023 out-of-range pagination is rejected with 400 and pageSize 50 is accepted', async () => {
    expect((await listArticles(guest, { page: 0 })).status()).toBe(400);
    expect((await listArticles(guest, { pageSize: 0 })).status()).toBe(400);
    expect((await listArticles(guest, { pageSize: 51 })).status()).toBe(400);
    expect((await listArticles(guest, { pageSize: 50 })).status()).toBe(200);
  });
});

test.describe('Article list API, owned records (dev)', () => {
  runIfEnv(test, ['dev']);

  let guest: APIRequestContext;
  let author: Session;
  let owned: OwnedRecords;

  test.beforeEach(async () => {
    guest = await guestContext();
    author = await sessionFor(AUTHOR);
    owned = new OwnedRecords();
  });

  test.afterEach(async () => {
    try {
      await test.step('Delete this test’s owned qa-auto articles by id', () =>
        envGuard(() => owned.deleteAll(author.ctx)));

      const left = await test.step('Check the owned articles are gone', () => owned.remainingIds(author.ctx));

      expect(left, 'owned articles left after cleanup').toEqual([]);
    } finally {
      await author.ctx.dispose();
      await guest.dispose();
    }
  });

  test('TC-API-024 search matches a term in the body regardless of case', async ({}, testInfo) => {
    const term = `qaterm${Date.now()}`;
    const title = uniqueName(testInfo, 'search');

    const res = await test.step(`Create published article "${title}" as AUTHOR`, () =>
      envGuard(() =>
        createArticle(author.ctx, {
          title,
          body: `Owned qa-auto body. It mentions ${term.toUpperCase()} only here.`,
          status: 'published',
        }),
      ));

    const id = await owned.registerCreated(res, title);
    expect(res.ok()).toBe(true);

    const found = await listArticles(guest, { search: term });
    expect(found.status()).toBe(200);
    const items = itemsOf<Article>(await found.json());
    expect(items.map((a) => a.id)).toContain(id);
    expect(items.filter((a) => !`${a.title} ${a.body}`.toLowerCase().includes(term))).toEqual([]);
  });

  test('TC-API-025 category filter takes a slug and returns only that category', async ({}, testInfo) => {
    const categories = categoriesOf(await (await listCategories(guest)).json());
    expect(categories.length).toBeGreaterThan(0);
    const category = categories[0];
    const term = `qaterm${Date.now()}`;
    const title = uniqueName(testInfo, 'category');

    const res = await test.step(`Create published article "${title}" in category "${category.slug}" as AUTHOR`, () =>
      envGuard(() =>
        createArticle(author.ctx, {
          title,
          body: `Owned qa-auto body for the category filter, term ${term}.`,
          status: 'published',
          category_id: category.id,
        }),
      ));

    const id = await owned.registerCreated(res, title);
    expect(res.ok()).toBe(true);

    const found = await listArticles(guest, { category: category.slug, search: term });
    expect(found.status()).toBe(200);
    const items = itemsOf<Article>(await found.json());
    expect(items.map((a) => a.id)).toContain(id);
    expect(items.filter((a) => a.category_id !== category.id)).toEqual([]);
  });

  test('TC-API-076 pageSize limits the items and pages do not overlap', async ({}, testInfo) => {
    const term = `qaterm${Date.now()}`;
    for (const label of ['page-a', 'page-b']) {
      const title = uniqueName(testInfo, label);

      const res = await test.step(`Create published article "${title}" as AUTHOR`, () =>
        envGuard(() =>
          createArticle(author.ctx, {
            title,
            body: `Owned qa-auto body for pagination, term ${term}.`,
            status: 'published',
          }),
        ));

      await owned.registerCreated(res, title);
      expect(res.ok()).toBe(true);
    }

    const first = itemsOf<Article>(await (await listArticles(guest, { search: term, pageSize: 1, page: 1 })).json());
    const second = itemsOf<Article>(await (await listArticles(guest, { search: term, pageSize: 1, page: 2 })).json());
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(first[0].id).not.toBe(second[0].id);
    expect([...owned.articleIds].sort()).toEqual([first[0].id, second[0].id].sort());
  });

  test('TC-API-033 articles delay parameter adds at least the requested time', async ({}, testInfo) => {
    // Bound: the server waits >= 500 ms before answering, so the delayed request must take >= 500 ms and
    // >= 400 ms more than the fastest of three undelayed requests (100 ms margin for network jitter; the
    // 2026-12-19 sample spread was 175 ms). No upper bound beyond Playwright's timeout; no fixed waits.
    // The cap value is undocumented (catalog Q4), so the cap is not asserted.
    const term = `qaterm${Date.now()}`;
    const title = uniqueName(testInfo, 'delay');

    const res = await test.step(`Create published article "${title}" as AUTHOR`, () =>
      envGuard(() =>
        createArticle(author.ctx, {
          title,
          body: `Owned qa-auto body for the delay check, term ${term}.`,
          status: 'published',
        }),
      ));

    const id = await owned.registerCreated(res, title);
    expect(res.ok()).toBe(true);

    const baselines: number[] = [];
    for (let run = 0; run < 3; run += 1) {
      const { result, ms } = await timed(() => listArticles(guest, { search: term }));
      expect(result.status()).toBe(200);
      baselines.push(ms);
    }
    const delayed = await timed(() => listArticles(guest, { search: term, delay: 500 }));
    expect(delayed.result.status()).toBe(200);
    expect(itemsOf<Article>(await delayed.result.json()).map((a) => a.id)).toEqual([id]);
    expect(delayed.ms).toBeGreaterThanOrEqual(500);
    expect(delayed.ms).toBeGreaterThanOrEqual(Math.min(...baselines) + 400);
  });
});
