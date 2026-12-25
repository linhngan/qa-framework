import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { envGuard } from '../../../env/envGuard';
import { AUTHOR } from '../../support/users';
import {
  OwnedRecords,
  createArticle,
  deleteComment,
  findIdByField,
  guestContext,
  listComments,
  postComment,
  sessionFor,
  timed,
  uniqueName,
  type Session,
} from '../../support/api';

// Catalog: "Comments" (SCRUM-143..147) and TC-API-042 (SCRUM-145). Comments go only on this test's own
// published article; deleting that article removes them by database cascade (db-map), so cleanup stays by id.
// Expected statuses follow the requirement (rule 40, A5): 201 on create (SCRUM-144; contract shows 200, Q1),
// 422 validation_error (SCRUM-146). TC-API-040 needs an approved seeded-comment source (Q9) and is not written.

const INVALID_COMMENTS = [
  { rule: 'a name of 1 character', data: { author_name: 'Q', body: 'A valid qa-auto comment body.' } },
  { rule: 'a body of 2 characters', data: { author_name: 'QA Auto', body: 'ab' } },
  { rule: 'a body of 1001 characters', data: { author_name: 'QA Auto', body: 'x'.repeat(1001) } },
  {
    rule: 'a malformed email',
    data: { author_name: 'QA Auto', author_email: 'not-an-email', body: 'A valid qa-auto comment body.' },
  },
];

test.describe('Comments API (dev)', () => {
  runIfEnv(test, ['dev']);

  let guest: APIRequestContext;
  let author: Session;
  let owned: OwnedRecords;
  let articleId: number;
  let posted: string[];

  test.beforeEach(async ({}, testInfo) => {
    guest = await guestContext();
    author = await sessionFor(AUTHOR);
    owned = new OwnedRecords();
    posted = [];
    const title = uniqueName(testInfo, 'comments');

    const res = await test.step(`Create published article "${title}" as AUTHOR`, () =>
      envGuard(() =>
        createArticle(author.ctx, { title, body: 'Owned qa-auto body for comment checks.', status: 'published' }),
      ));

    articleId = (await owned.registerCreated(res, title)) as number;
    expect(res.ok(), 'setup: the owned article was created').toBe(true);
  });

  test.afterEach(async () => {
    try {
      await test.step('Delete this test’s owned qa-auto articles by id (their comments cascade)', () =>
        envGuard(() => owned.deleteAll(author.ctx)));

      const left = await test.step('Check the owned articles are gone', () => owned.remainingIds(author.ctx));

      expect(left, 'owned articles left after cleanup').toEqual([]);

      // The cascade (db-map) observed, not assumed: no comment this test posted is readable once its article is gone.
      const after = await listComments(guest, articleId);
      const afterText = await after.text();
      expect(
        posted.filter((text) => afterText.includes(text)),
        `comments readable after their article was deleted (status ${after.status()})`,
      ).toEqual([]);
    } finally {
      await author.ctx.dispose();
      await guest.dispose();
    }
  });

  test('TC-API-041 guest posts a comment without logging in and it appears in the list', async ({}, testInfo) => {
    const text = `${uniqueName(testInfo, 'comment')} says thanks`;

    const res = await test.step(`Post comment "${text}" as a guest`, () =>
      envGuard(() => postComment(guest, articleId, { author_name: 'QA Auto', body: text })));

    posted.push(text);
    expect(res.status()).toBe(201);
    const list = await listComments(guest, articleId);
    expect(list.status()).toBe(200);
    expect(await list.text()).toContain(text);
  });

  test('TC-API-043 comment validation rejects a short name, a short or long body and a malformed email, and accepts the bounds', async ({}, testInfo) => {
    // Bounds from the seed (catalog Q3): name >= 2, body 3..1000. The article is this test's own and starts empty.
    const before = await (await listComments(guest, articleId)).text();

    for (const invalid of INVALID_COMMENTS) {
      const res = await test.step(`Try to post a comment with ${invalid.rule} as a guest`, () =>
        envGuard(() => postComment(guest, articleId, invalid.data)));

      expect(res.status(), invalid.rule).toBe(422);
      const body = await res.json();
      expect(body.error, invalid.rule).toBe('validation_error');
      // The specific messages arrive as `messages: string[]` (observed 2026-12-20; undocumented, catalog Q2).
      expect(body.messages, invalid.rule).toContainEqual(expect.stringMatching(/\S/));
    }

    expect(await (await listComments(guest, articleId)).text(), 'no rejected comment was saved').toBe(before);

    const marker = uniqueName(testInfo, 'bound');
    const accepted = [
      { rule: 'a name of 2 characters', data: { author_name: 'QA', body: `${marker} name of two` } },
      { rule: 'a body of 3 characters', data: { author_name: 'QA Auto', body: 'qa3' } },
      { rule: 'a body of 1000 characters', data: { author_name: 'QA Auto', body: marker.padEnd(1000, 'y') } },
    ];
    for (const valid of accepted) {
      const res = await test.step(`Post a comment with ${valid.rule} as a guest`, () =>
        envGuard(() => postComment(guest, articleId, valid.data)));

      posted.push(valid.data.body);
      expect(res.status(), valid.rule).toBe(201);
    }

    const list = await (await listComments(guest, articleId)).text();
    expect(accepted.filter((valid) => !list.includes(valid.data.body)).map((valid) => valid.rule)).toEqual([]);
  });

  test('TC-API-072 comment deletion is refused for a guest and allowed for the article author', async ({}, testInfo) => {
    // Guided practice. The rule is "article author or admin" (SCRUM-147; comments have no user link).
    // The third role, another author expecting 403, waits for a second course identity (catalog Q8).
    const text = `${uniqueName(testInfo, 'moderate')} guest comment`;

    const created = await test.step(`Post comment "${text}" as a guest`, () =>
      envGuard(() => postComment(guest, articleId, { author_name: 'QA Auto', body: text })));

    posted.push(text);
    expect(created.ok()).toBe(true);
    const commentId = findIdByField(await created.json(), 'body', text) as number;
    expect(Number.isInteger(commentId), 'the created comment id is in the response').toBe(true);

    const asGuest = await test.step(`Try to delete comment ${commentId} as a guest`, () =>
      envGuard(() => deleteComment(guest, commentId)));

    expect(asGuest.status()).toBe(401);

    const asOwner = await test.step(`Delete comment ${commentId} as the article author`, () =>
      envGuard(() => deleteComment(author.ctx, commentId)));

    expect(asOwner.status()).toBe(200);
    expect(await (await listComments(guest, articleId)).text()).not.toContain(text);
  });

  test('TC-API-042 comments delay parameter adds at least the requested time', async () => {
    // Same bound as TC-API-033: >= 500 ms and >= 400 ms over the fastest of three undelayed requests.
    // The cap value is undocumented (catalog Q4), so the cap is not asserted.
    const baselines: number[] = [];
    let baselineText = '';
    for (let run = 0; run < 3; run += 1) {
      const { result, ms } = await timed(() => listComments(guest, articleId));
      expect(result.status()).toBe(200);
      baselineText = await result.text();
      baselines.push(ms);
    }
    const delayed = await timed(() => listComments(guest, articleId, { delay: 500 }));
    expect(delayed.result.status()).toBe(200);
    expect(await delayed.result.text()).toBe(baselineText);
    expect(delayed.ms).toBeGreaterThanOrEqual(500);
    expect(delayed.ms).toBeGreaterThanOrEqual(Math.min(...baselines) + 400);
  });
});
