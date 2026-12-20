// Isolated checks for tests/support/api.ts (Week 3 T05). Runs Playwright on safety/fixtures/api with dummy
// contexts only: no browser, no request context, no network (G6).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { childEnv, type ChildEnv } from './support/child.ts';

const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const config = fileURLToPath(new URL('./fixtures/api/playwright.config.ts', import.meta.url));

interface JsonSuite {
  title: string;
  specs?: { title: string; tests: { status: string }[] }[];
  suites?: JsonSuite[];
}

function collect(suite: JsonSuite, out: string[] = []): string[] {
  for (const spec of suite.specs ?? []) out.push(`${suite.title} > ${spec.title}: ${spec.tests[0].status}`);
  for (const child of suite.suites ?? []) collect(child, out);
  return out;
}

function run(vars: ChildEnv) {
  return spawnSync(process.execPath, [cli, 'test', '--config', config], { env: childEnv(vars), encoding: 'utf8' });
}

function results(vars: ChildEnv): string[] {
  const result = run(vars);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const report = JSON.parse(result.stdout) as { suites: JsonSuite[] };
  return report.suites.flatMap((suite) => collect(suite));
}

const ANY = [
  'api helpers on any target > guest options carry no cookies and no Authorization header: expected',
  'api helpers on any target > bearer options carry only the given token and no cookies: expected',
  'api helpers on any target > roles without a course identity throw instead of guessing: expected',
  'api helpers on any target > registerCreated ignores a refused create and finds a wrapped id: expected',
];

describe('api helpers inside Playwright (dummy contexts, no network)', () => {
  it('on dev: cleanup deletes only registered ids; the prod-only check does not run', () => {
    assert.deepEqual(results({ APP_ENV: 'dev' }), [
      ...ANY,
      'api helpers on prod > envGuard blocks owned cleanup before any request is sent: skipped',
      'api helpers on dev > owned cleanup deletes only the registered ids, one by one: expected',
      'api helpers on dev > remainingIds reports ids that are still readable: expected',
    ]);
  });

  it('on prod: envGuard blocks owned cleanup before any request; dev-only checks do not run', () => {
    assert.deepEqual(results({ APP_ENV: 'prod' }), [
      ...ANY,
      'api helpers on prod > envGuard blocks owned cleanup before any request is sent: expected',
      'api helpers on dev > owned cleanup deletes only the registered ids, one by one: skipped',
      'api helpers on dev > remainingIds reports ids that are still readable: skipped',
    ]);
  });

  it('an invalid APP_ENV stops the helpers from loading', () => {
    const result = run({ APP_ENV: 'staging' });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, /APP_ENV must be exactly 'dev' or 'prod'/);
  });

  it('a BASE_URL that is not the canonical address stops the helpers from loading', () => {
    const result = run({ APP_ENV: 'dev', BASE_URL: 'https://example.invalid' });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, /BASE_URL does not match the canonical address/);
  });
});
