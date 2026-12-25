// Role fixtures for browser tests (Week 3 T06). Specs import `test` and `expect` from here instead of
// @playwright/test when they need a signed-in page; anonymous tests keep the plain `page` fixture.
// The target comes only from tests/support/env.ts (getTarget() in env/target.ts); nothing is set globally.
import { test as base, expect, type APIRequest, type APIRequestContext, type Page } from '@playwright/test';
import { baseURL } from './env';
import { AUTHOR, type TestUser } from './users';
import { adminUser, guestContextOptions, login } from './api';

export type SessionState = Awaited<ReturnType<APIRequestContext['storageState']>>;

export interface AuthState {
  userId: number;
  email: string;
  role: string;
  storageState: SessionState;
}

/**
 * Checks the session cookies the login set against the resolved target: each cookie belongs to the target host
 * (or a parent domain), is HttpOnly, and is Secure exactly when the target is https (observed contract, TC-API-015).
 * Throws without printing any cookie value.
 */
export function checkSessionCookies(state: SessionState, targetURL: string): void {
  const { hostname, protocol } = new URL(targetURL);
  const secure = protocol === 'https:';
  if (state.cookies.length === 0) throw new Error('login set no session cookie');
  for (const cookie of state.cookies) {
    const domain = cookie.domain.replace(/^\./, '');
    if (hostname !== domain && !hostname.endsWith(`.${domain}`)) {
      throw new Error(`session cookie "${cookie.name}" is for another host`);
    }
    if (cookie.secure !== secure)
      throw new Error(`session cookie "${cookie.name}" Secure flag does not match the target`);
    if (!cookie.httpOnly) throw new Error(`session cookie "${cookie.name}" is not HttpOnly`);
  }
}

/** Logs in through the API once and returns the user and the cookies the server set. Fixture setup, not a test case. */
export async function apiLogin(request: APIRequest, user: TestUser, label: string): Promise<AuthState> {
  const ctx = await request.newContext(guestContextOptions());
  try {
    const res = await login(ctx, user);
    if (res.status() !== 200) throw new Error(`${label} login failed with status ${res.status()} (fixture setup)`);
    const body = await res.json();
    // Token location: the session lives only in this worker's memory (the cookies below) and is never
    // written to disk or printed. The response token itself is not kept.
    const storageState = await ctx.storageState();
    checkSessionCookies(storageState, baseURL);
    return { userId: body.user.id, email: body.user.email, role: body.user.role, storageState };
  } finally {
    await ctx.dispose();
  }
}

export const test = base.extend<{ authedPage: Page; adminPage: Page }, { authState: AuthState; adminState: AuthState }>(
  {
    // One API login per worker for each role, started only when a test asks for that role.
    authState: [
      async ({ playwright }, use) => {
        await use(await apiLogin(playwright.request, AUTHOR, 'AUTHOR'));
      },
      { scope: 'worker' },
    ],
    // No course admin identity exists yet: adminUser() throws "(catalog Q8)" before any request is sent.
    adminState: [
      async ({ playwright }, use) => {
        await use(await apiLogin(playwright.request, adminUser(), 'ADMIN'));
      },
      { scope: 'worker' },
    ],
    // Each test gets a fresh browser context built from the in-memory state, closed after the test.
    authedPage: async ({ browser, authState }, use) => {
      const context = await browser.newContext({ baseURL, storageState: authState.storageState });
      try {
        await use(await context.newPage());
      } finally {
        await context.close();
      }
    },
    adminPage: async ({ browser, adminState }, use) => {
      const context = await browser.newContext({ baseURL, storageState: adminState.storageState });
      try {
        await use(await context.newPage());
      } finally {
        await context.close();
      }
    },
  },
);

export { expect };
