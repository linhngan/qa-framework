// API helpers for tests/blog/api (Week 3 T05). Rules: .claude/rules/40-api-swagger.md, G1–G3, D2–D5.
// Helpers send requests and return responses. Specs own every assertion and wrap every
// data-changing call in test.step + envGuard (G3), as with Page Objects. Helpers never log a token.
import { request, type APIRequestContext, type APIResponse, type TestInfo } from '@playwright/test';
import { baseURL } from './env';
import type { TestUser } from './users';

/** Request-context options with no login at all: no cookies, no Authorization header. */
export function guestContextOptions() {
  return { baseURL, storageState: { cookies: [], origins: [] }, extraHTTPHeaders: {} as Record<string, string> };
}

/** Request-context options that authenticate only with the given Bearer token (no cookies). */
export function bearerContextOptions(token: string) {
  return { ...guestContextOptions(), extraHTTPHeaders: { authorization: `Bearer ${token}` } };
}

/** A fresh context for a guest. Never the built-in `request` fixture, so nothing is inherited. */
export function guestContext(): Promise<APIRequestContext> {
  return request.newContext(guestContextOptions());
}

/** POST /api/auth/login with a course teaching identity. Returns the raw response for the spec to assert. */
export function login(ctx: APIRequestContext, user: TestUser): Promise<APIResponse> {
  return ctx.post('/api/auth/login', { data: { email: user.email, password: user.password } });
}

export interface Session {
  /** A context that sends only this user's Bearer token. Dispose it in afterEach. */
  ctx: APIRequestContext;
  userId: number;
}

/** Logs in through a throwaway context, then returns a new Bearer-only context. Throws if login fails. */
export async function sessionFor(user: TestUser): Promise<Session> {
  const temp = await guestContext();
  try {
    const res = await login(temp, user);
    if (res.status() !== 200) throw new Error(`login for a teaching identity failed with status ${res.status()}`);
    const body = (await res.json()) as { token: string; user: { id: number } };
    return { ctx: await request.newContext(bearerContextOptions(body.token)), userId: body.user.id };
  } finally {
    await temp.dispose();
  }
}

/** No course-designated identity exists yet for these roles (catalog Q8). Tests needing them are not written. */
export function otherAuthorUser(): TestUser {
  throw new Error('No course identity for a second author (catalog Q8).');
}
export function adminUser(): TestUser {
  throw new Error('No course identity for an admin (catalog Q8).');
}

/** A recognizable, unique name for a record this test creates (D3). */
export function uniqueName(testInfo: TestInfo, label = 'rec'): string {
  return `qa-auto-${label}-${testInfo.testId}-${Date.now()}`;
}

// ---- Reads and writes. Writes are called by specs inside test.step + envGuard. ----

export interface ArticleInput {
  title: string;
  body: string;
  status?: 'draft' | 'published';
  excerpt?: string;
  category_id?: number;
}

export interface Article {
  id: number;
  title: string;
  body: string;
  status: string;
  author_id: number;
  category_id: number | null;
}

export type Query = Record<string, string | number>;

export const listArticles = (ctx: APIRequestContext, params: Query = {}) => ctx.get('/api/articles', { params });
export const getArticle = (ctx: APIRequestContext, id: number) => ctx.get(`/api/articles/${id}`);
export const createArticle = (ctx: APIRequestContext, data: Partial<ArticleInput>) =>
  ctx.post('/api/articles', { data });
export const updateArticle = (ctx: APIRequestContext, id: number, data: Partial<ArticleInput>) =>
  ctx.patch(`/api/articles/${id}`, { data });
export const deleteArticle = (ctx: APIRequestContext, id: number) => ctx.delete(`/api/articles/${id}`);
/** Ends the session of this context. Observed 2026-12-19: clears the cookie; the bearer token still works (catalog Q11). */
export const logout = (ctx: APIRequestContext) => ctx.post('/api/auth/logout');

export const listComments = (ctx: APIRequestContext, articleId: number, params: Query = {}) =>
  ctx.get(`/api/articles/${articleId}/comments`, { params });
export const postComment = (
  ctx: APIRequestContext,
  articleId: number,
  data: { author_name?: string; author_email?: string; body?: string },
) => ctx.post(`/api/articles/${articleId}/comments`, { data });
export const deleteComment = (ctx: APIRequestContext, id: number) => ctx.delete(`/api/comments/${id}`);
export const listCategories = (ctx: APIRequestContext) => ctx.get('/api/categories');

// ---- Response readers. Shapes not in the contract are marked; a mismatch fails loudly. ----

/** `{items: [...]}` from a list response (observed 2026-12-19, catalog Q10; not documented). */
export function itemsOf<T>(body: unknown): T[] {
  const list = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(list)) throw new Error('expected a list response shaped {items: [...]} (catalog Q10)');
  return list as T[];
}

/** Categories as a plain array or `{items}`: the shape is undocumented and not yet observed (catalog Q10). */
/** GET /api/categories returns `{categories: [...]}` (observed 2026-12-20 on dev; undocumented, catalog Q10). */
export function categoriesOf(body: unknown): { id: number; slug: string }[] {
  const list = (body as { categories?: unknown } | null)?.categories;
  if (!Array.isArray(list)) throw new Error('expected a categories response shaped {categories: [...]} (catalog Q10)');
  return list;
}

/**
 * The object whose `field` equals `value`, at the top level or one level down. Create and single-record
 * responses are "wrapped" in an undocumented way (catalog Q10), so this looks instead of assuming a wrapper.
 */
export function findRecord<T>(body: unknown, field: string, value: unknown): T | undefined {
  const candidates: unknown[] = [body];
  if (body !== null && typeof body === 'object') candidates.push(...Object.values(body));
  for (const candidate of candidates) {
    if (candidate === null || typeof candidate !== 'object' || Array.isArray(candidate)) continue;
    if ((candidate as Record<string, unknown>)[field] === value) return candidate as T;
  }
  return undefined;
}

/** The integer id of the object whose `field` equals `value` (see findRecord). */
export function findIdByField(body: unknown, field: string, value: unknown): number | undefined {
  const id = findRecord<{ id?: unknown }>(body, field, value)?.id;
  return Number.isInteger(id) ? (id as number) : undefined;
}

/** True for null or a string (for nullable text fields such as `bio`). */
export const isNullOrString = (value: unknown): boolean => value === null || typeof value === 'string';

/** Lower-cased attributes of one Set-Cookie header, without the name=value pair. */
export function cookieAttributes(setCookie: string): string[] {
  return setCookie
    .split(';')
    .slice(1)
    .map((part) => part.trim().toLowerCase());
}

/** All Set-Cookie header values of a response. */
export const setCookies = (res: APIResponse): string[] =>
  res
    .headersArray()
    .filter((header) => header.name.toLowerCase() === 'set-cookie')
    .map((header) => header.value);

/** Runs a request and measures its wall-clock time in milliseconds. */
export async function timed<T>(action: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await action();
  return { result, ms: performance.now() - start };
}

// ---- Owned records (D3–D5). ----

type Deleter = Pick<APIRequestContext, 'delete'>;
type Getter = Pick<APIRequestContext, 'get'>;

/**
 * Article ids this test created. Register right after the create response, before any assertion,
 * so teardown can delete them even when the test fails. Deletes only these ids: never by search,
 * prefix or "all" (D5). Comments on these articles are removed by the database cascade (db-map).
 */
export class OwnedRecords {
  readonly articleIds: number[] = [];

  /**
   * Registers the created article from a 2xx create response, found by a unique value it was created with
   * (its title by default). Returns its id, or undefined if nothing was created.
   */
  async registerCreated(res: APIResponse, value: string, field = 'title'): Promise<number | undefined> {
    if (!res.ok()) return undefined;
    const id = findIdByField(await res.json(), field, value);
    if (id === undefined) {
      throw new Error(
        `created article with ${field} "${value}" was not found in the response; delete it by hand (catalog Q10)`,
      );
    }
    this.articleIds.push(id);
    return id;
  }

  /** Deletes every registered article by id. Call inside test.step + envGuard. Returns the status per id. */
  async deleteAll(ctx: Deleter): Promise<{ id: number; status: number }[]> {
    const results: { id: number; status: number }[] = [];
    for (const id of this.articleIds) {
      const res = await ctx.delete(`/api/articles/${id}`);
      results.push({ id, status: res.status() });
    }
    return results;
  }

  /** Registered ids that a read still finds (anything other than 404). */
  async remainingIds(ctx: Getter): Promise<number[]> {
    const left: number[] = [];
    for (const id of this.articleIds) {
      const res = await ctx.get(`/api/articles/${id}`);
      if (res.status() !== 404) left.push(id);
    }
    return left;
  }
}
