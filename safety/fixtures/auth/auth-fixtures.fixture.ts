import { test, expect, checkSessionCookies, type SessionState } from '../../../tests/support/fixtures.ts';
import { getTarget } from '../../../env/target.ts';

type Cookie = SessionState['cookies'][number];

const target = getTarget().baseURL;
const { hostname, protocol } = new URL(target);
const good: Cookie = {
  name: 'session',
  value: 'dummy',
  domain: hostname,
  path: '/',
  expires: -1,
  httpOnly: true,
  secure: protocol === 'https:',
  sameSite: 'Lax',
};
const stateWith = (...cookies: Cookie[]): SessionState => ({ cookies, origins: [] });

test.describe('auth fixtures: session cookie check (dummy state, no network)', () => {
  test('cookies for the resolved target host pass', () => {
    expect(() => checkSessionCookies(stateWith(good), target)).not.toThrow();
  });

  test('a cookie for a parent domain of the target passes', () => {
    const parent = hostname.split('.').slice(1).join('.');
    expect(() => checkSessionCookies(stateWith({ ...good, domain: `.${parent}` }), target)).not.toThrow();
  });

  test('a cookie for another host is refused', () => {
    expect(() => checkSessionCookies(stateWith({ ...good, domain: 'example.invalid' }), target)).toThrow(
      /another host/,
    );
  });

  test('a Secure flag that does not match the target is refused', () => {
    expect(() => checkSessionCookies(stateWith({ ...good, secure: !good.secure }), target)).toThrow(/Secure/);
  });

  test('a cookie that is not HttpOnly is refused', () => {
    expect(() => checkSessionCookies(stateWith({ ...good, httpOnly: false }), target)).toThrow(/HttpOnly/);
  });

  test('no session cookie is refused', () => {
    expect(() => checkSessionCookies(stateWith(), target)).toThrow(/no session cookie/);
  });

  test('errors never include the cookie value', () => {
    expect(() => checkSessionCookies(stateWith({ ...good, httpOnly: false }), target)).not.toThrow(/dummy/);
  });
});

test.describe('auth fixtures: admin identity', () => {
  // Runs last: the worker fixture fails on purpose, before any request, because no admin identity exists (Q8).
  test('adminState stops with the Q8 message before any login request', async ({ adminState }) => {
    expect(adminState.role).toBe('admin');
  });
});
