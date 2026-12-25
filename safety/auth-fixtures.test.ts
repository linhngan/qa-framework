// Isolated checks for tests/support/fixtures.ts (Week 3 T06). Runs Playwright on safety/fixtures/auth with
// dummy cookie states only: no page, no browser, no request, no network (G6).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { childEnv, type ChildEnv } from './support/child.ts';

const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const config = fileURLToPath(new URL('./fixtures/auth/playwright.config.ts', import.meta.url));

interface JsonSuite {
  title: string;
  specs?: { title: string; tests: { status: string; results: { error?: { message?: string } }[] }[] }[];
  suites?: JsonSuite[];
}

function collect(suite: JsonSuite, out: { line: string; error: string }[] = []) {
  for (const spec of suite.specs ?? []) {
    const result = spec.tests[0];
    out.push({
      line: `${suite.title} > ${spec.title}: ${result.status}`,
      error: result.results[0]?.error?.message ?? '',
    });
  }
  for (const child of suite.suites ?? []) collect(child, out);
  return out;
}

function run(vars: ChildEnv) {
  return spawnSync(process.execPath, [cli, 'test', '--config', config], { env: childEnv(vars), encoding: 'utf8' });
}

const COOKIE = 'auth fixtures: session cookie check (dummy state, no network)';
const EXPECTED = [
  `${COOKIE} > cookies for the resolved target host pass: expected`,
  `${COOKIE} > a cookie for a parent domain of the target passes: expected`,
  `${COOKIE} > a cookie for another host is refused: expected`,
  `${COOKIE} > a Secure flag that does not match the target is refused: expected`,
  `${COOKIE} > a cookie that is not HttpOnly is refused: expected`,
  `${COOKIE} > no session cookie is refused: expected`,
  `${COOKIE} > errors never include the cookie value: expected`,
  'auth fixtures: admin identity > adminState stops with the Q8 message before any login request: unexpected',
];

describe('auth fixtures inside Playwright (dummy state, no network)', () => {
  for (const env of ['dev', 'prod']) {
    it(`on ${env}: the cookie check follows the resolved target, and the admin fixture fails with Q8`, () => {
      const result = run({ APP_ENV: env });
      // Exit 1 is expected: the admin check fails on purpose. Anything else is a broken run.
      assert.equal(result.status, 1, result.stderr);
      const report: { suites: JsonSuite[] } = JSON.parse(result.stdout);
      const rows = report.suites.flatMap((suite) => collect(suite));
      assert.deepEqual(
        rows.map((row) => row.line),
        EXPECTED,
      );
      assert.match(rows[rows.length - 1].error, /No course identity for an admin \(catalog Q8\)/);
    });
  }

  it('an invalid APP_ENV stops the fixtures from loading', () => {
    const result = run({ APP_ENV: 'staging' });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, /APP_ENV must be exactly 'dev' or 'prod'/);
  });

  it('a BASE_URL that is not the canonical address stops the fixtures from loading', () => {
    const result = run({ APP_ENV: 'dev', BASE_URL: 'https://example.invalid' });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, /BASE_URL does not match the canonical address/);
  });
});
