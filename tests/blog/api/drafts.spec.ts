import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { envGuard } from '../../../env/envGuard';
import { AUTHOR } from '../../support/users';
import {
  OwnedRecords,
  createArticle,
  getArticle,
  guestContext,
  itemsOf,
  listArticles,
  sessionFor,
  uniqueName,
  type Article,
  type Session,
} from '../../support/api';

// Catalog: "Listing and drafts" (SCRUM-16, SCRUM-141). Each test makes its own draft; no seeded draft is assumed (Q9).
// TC-API-070 asserts the privacy expectation, not the disclosure the seed pins (catalog CONFLICT, Q5).
// If dev discloses the draft, this test fails and the failure stays for the review decision (rule 40, A5).
// TC-API-071 needs a second author (Q8) and is not written.
test.describe('Draft visibility API (dev)', () => {
  runIfEnv(test, ['dev']);

  let guest: APIRequestContext;
  let author: Session;
  let owned: OwnedRecords;
  let draftId: number;
  let draftTitle: string;

  test.beforeEach(async ({}, testInfo) => {
    guest = await guestContext();
    author = await sessionFor(AUTHOR);
    owned = new OwnedRecords();
    draftTitle = uniqueName(testInfo, 'draft');

    const res = await test.step(`Create draft article "${draftTitle}" as AUTHOR`, () =>
      envGuard(() =>
        createArticle(author.ctx, { title: draftTitle, body: 'Owned qa-auto draft body.', status: 'draft' }),
      ));

    draftId = (await owned.registerCreated(res, draftTitle)) as number;
    expect(res.ok(), 'setup: the owned draft was created').toBe(true);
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

  test('TC-API-021 guest asking for drafts still gets only published articles', async () => {
    const res = await listArticles(guest, { status: 'draft', search: draftTitle });
    expect(res.status()).toBe(200);
    const items = itemsOf<Article>(await res.json());
    expect(items.map((a) => a.id)).not.toContain(draftId);
    expect(items.filter((a) => a.status !== 'published')).toEqual([]);
  });

  test('TC-API-022 author lists their own drafts', async () => {
    const res = await listArticles(author.ctx, { status: 'draft', search: draftTitle });
    expect(res.status()).toBe(200);
    expect(itemsOf<Article>(await res.json()).map((a) => a.id)).toContain(draftId);
  });

  test('TC-API-070 guest cannot read a draft article by id', async () => {
    const res = await getArticle(guest, draftId);
    expect(res.ok(), `a guest must not receive a draft (got status ${res.status()})`).toBe(false);
    expect(await res.text()).not.toContain(draftTitle);
  });
});
