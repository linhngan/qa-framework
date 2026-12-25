import { test, expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv.ts';
import { envGuard, EnvGuardError } from '../../../env/envGuard.ts';
import { getTarget } from '../../../env/target.ts';
import {
  OwnedRecords,
  adminUser,
  bearerContextOptions,
  guestContextOptions,
  otherAuthorUser,
} from '../../../tests/support/api.ts';

// Dummy context: records each call and answers without any network.
function fakeContext(getStatus = 404) {
  const calls: string[] = [];
  const ctx = {
    delete: async (url: string) => {
      calls.push(`DELETE ${url}`);
      return { status: () => 200 };
    },
    get: async (url: string) => {
      calls.push(`GET ${url}`);
      return { status: () => getStatus };
    },
  };
  return { calls, ctx: ctx as unknown as APIRequestContext };
}

const fakeResponse = (ok: boolean, body: unknown) =>
  ({ ok: () => ok, json: async () => body }) as unknown as APIResponse;

test.describe('api helpers on any target', () => {
  test('guest options carry no cookies and no Authorization header', () => {
    const options = guestContextOptions();
    expect(options.baseURL).toBe(getTarget().baseURL);
    expect(options.storageState).toEqual({ cookies: [], origins: [] });
    expect(options.extraHTTPHeaders).toEqual({});
  });

  test('bearer options carry only the given token and no cookies', () => {
    const options = bearerContextOptions('dummy-token');
    expect(options.extraHTTPHeaders).toEqual({ authorization: 'Bearer dummy-token' });
    expect(options.storageState).toEqual({ cookies: [], origins: [] });
  });

  test('roles without a course identity throw instead of guessing', () => {
    expect(() => otherAuthorUser()).toThrow(/Q8/);
    expect(() => adminUser()).toThrow(/Q8/);
  });

  test('registerCreated ignores a refused create and finds a wrapped id', async () => {
    const owned = new OwnedRecords();
    expect(await owned.registerCreated(fakeResponse(false, {}), 'qa-auto-x')).toBeUndefined();
    expect(
      await owned.registerCreated(fakeResponse(true, { article: { id: 5, title: 'qa-auto-x' } }), 'qa-auto-x'),
    ).toBe(5);
    await expect(owned.registerCreated(fakeResponse(true, { other: 1 }), 'qa-auto-y')).rejects.toThrow(/by hand/);
    expect(owned.articleIds).toEqual([5]);
  });
});

test.describe('api helpers on prod', () => {
  runIfEnv(test, ['prod']);

  test('envGuard blocks owned cleanup before any request is sent', () => {
    const owned = new OwnedRecords();
    owned.articleIds.push(1, 2);
    const fake = fakeContext();
    expect(() => envGuard(() => owned.deleteAll(fake.ctx))).toThrow(EnvGuardError);
    expect(fake.calls).toEqual([]);
  });
});

test.describe('api helpers on dev', () => {
  runIfEnv(test, ['dev']);

  test('owned cleanup deletes only the registered ids, one by one', async () => {
    const owned = new OwnedRecords();
    owned.articleIds.push(7, 9);
    const fake = fakeContext();
    expect(await envGuard(() => owned.deleteAll(fake.ctx))).toEqual([
      { id: 7, status: 200 },
      { id: 9, status: 200 },
    ]);
    expect(await owned.remainingIds(fake.ctx)).toEqual([]);
    expect(fake.calls).toEqual([
      'DELETE /api/articles/7',
      'DELETE /api/articles/9',
      'GET /api/articles/7',
      'GET /api/articles/9',
    ]);
  });

  test('remainingIds reports ids that are still readable', async () => {
    const owned = new OwnedRecords();
    owned.articleIds.push(3);
    expect(await owned.remainingIds(fakeContext(200).ctx)).toEqual([3]);
  });
});
