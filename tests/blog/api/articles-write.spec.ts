import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { envGuard } from '../../../env/envGuard';
import { AUTHOR } from '../../support/users';
import {
  OwnedRecords,
  createArticle,
  deleteArticle,
  findRecord,
  getArticle,
  guestContext,
  listArticles,
  itemsOf,
  sessionFor,
  uniqueName,
  updateArticle,
  type Article,
  type Session,
} from '../../support/api';

// Catalog: vault/sources/test-catalog/blog-api.md, "Article create, update, delete and permissions" (SCRUM-17).
// Every data-changing request, including a guest's refused attempt, runs inside test.step + envGuard (G3).
// Status codes follow the requirement (rule 40, A5): create 201 per SCRUM-17 although the contract shows only
// 200 (catalog Q1). A difference is a finding for review, not a reason to change the expectation.
// TC-API-029, 030 and 031 need a second author and an admin (catalog Q8) and are not written.
test.describe('Article write API (dev)', () => {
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

  test('TC-API-026 author creates a draft article that is readable by id', async ({}, testInfo) => {
    const title = uniqueName(testInfo, 'create');

    const res = await test.step(`Create article "${title}" as AUTHOR without a status`, () =>
      envGuard(() => createArticle(author.ctx, { title, body: 'Owned qa-auto body for the create check.' })));

    const id = await owned.registerCreated(res, title);
    expect(res.status()).toBe(201);

    const read = await getArticle(author.ctx, id as number);
    expect(read.status()).toBe(200);
    const article = findRecord<Article>(await read.json(), 'id', id);
    expect(article?.title).toBe(title);
    expect(article?.status).toBe('draft');
    expect(article?.author_id).toBe(author.userId);
  });

  test('TC-API-028 guest cannot create an article and nothing is saved', async ({}, testInfo) => {
    const title = uniqueName(testInfo, 'guest-create');

    const res = await test.step(`Try to create article "${title}" as a guest`, () =>
      envGuard(() => createArticle(guest, { title, body: 'Owned qa-auto body that must not be saved.' })));

    await owned.registerCreated(res, title);
    expect(res.status()).toBe(401);

    const search = await listArticles(author.ctx, { search: title, status: 'draft' });
    expect(itemsOf<Article>(await search.json()).filter((a) => a.title === title)).toEqual([]);
  });

  test('TC-API-074 guest cannot change or delete an article', async ({}, testInfo) => {
    const title = uniqueName(testInfo, 'guest-write');

    const created = await test.step(`Create article "${title}" as AUTHOR`, () =>
      envGuard(() => createArticle(author.ctx, { title, body: 'Owned qa-auto body for the guest write check.' })));

    const id = (await owned.registerCreated(created, title)) as number;
    expect(created.ok()).toBe(true);

    const patch = await test.step(`Try to rename article ${id} as a guest`, () =>
      envGuard(() => updateArticle(guest, id, { title: `${title}-changed` })));

    expect(patch.status()).toBe(401);

    const remove = await test.step(`Try to delete article ${id} as a guest`, () =>
      envGuard(() => deleteArticle(guest, id)));

    expect(remove.status()).toBe(401);

    const read = await getArticle(author.ctx, id);
    expect(read.status()).toBe(200);
    expect(findRecord<Article>(await read.json(), 'id', id)?.title).toBe(title);
  });

  test('TC-API-075 author updates their own article and the new title is returned', async ({}, testInfo) => {
    const title = uniqueName(testInfo, 'update');

    const created = await test.step(`Create article "${title}" as AUTHOR`, () =>
      envGuard(() => createArticle(author.ctx, { title, body: 'Owned qa-auto body for the update check.' })));

    const id = (await owned.registerCreated(created, title)) as number;
    expect(created.ok()).toBe(true);

    const newTitle = `${title}-renamed`;

    const patch = await test.step(`Rename article ${id} to "${newTitle}" as AUTHOR`, () =>
      envGuard(() => updateArticle(author.ctx, id, { title: newTitle })));

    expect(patch.status()).toBe(200);

    const read = await getArticle(author.ctx, id);
    expect(read.status()).toBe(200);
    expect(findRecord<Article>(await read.json(), 'id', id)?.title).toBe(newTitle);
  });

  test('TC-API-032 deleted article returns 404', async ({}, testInfo) => {
    const title = uniqueName(testInfo, 'delete');

    const created = await test.step(`Create article "${title}" as AUTHOR`, () =>
      envGuard(() => createArticle(author.ctx, { title, body: 'Owned qa-auto body for the delete check.' })));

    const id = (await owned.registerCreated(created, title)) as number;
    expect(created.ok()).toBe(true);

    const remove = await test.step(`Delete article ${id} as AUTHOR`, () =>
      envGuard(() => deleteArticle(author.ctx, id)));

    // 200 or 204: the contract shows 200, a 204 needs no body (catalog Q1, rule 40 A2).
    expect([200, 204]).toContain(remove.status());
    expect((await getArticle(author.ctx, id)).status()).toBe(404);
  });

  test('TC-API-027 create rejects a missing title or a missing body and saves nothing', async ({}, testInfo) => {
    // Required fields come from the contract (title, body). Minimum lengths are not asserted (catalog Q3).
    const title = uniqueName(testInfo, 'no-body');
    const untitledBody = `Owned qa-auto body without a title, ${title}.`;

    const noTitle = await test.step('Try to create an article without a title as AUTHOR', () =>
      envGuard(() => createArticle(author.ctx, { body: untitledBody })));

    await owned.registerCreated(noTitle, untitledBody, 'body');
    expect(noTitle.status()).toBeGreaterThanOrEqual(400);
    expect(noTitle.status()).toBeLessThan(500);

    const noBody = await test.step(`Try to create article "${title}" without a body as AUTHOR`, () =>
      envGuard(() => createArticle(author.ctx, { title })));

    await owned.registerCreated(noBody, title);
    expect(noBody.status()).toBeGreaterThanOrEqual(400);
    expect(noBody.status()).toBeLessThan(500);

    const search = await listArticles(author.ctx, { search: title, status: 'draft' });
    expect(itemsOf<Article>(await search.json())).toEqual([]);
  });
});
