// Offline checks for the Week 3 T08 test-design workflow (rule 45, T5). No network, no agent
// run: they read the agent and command files and the saved contract snapshot.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(REPO, rel), 'utf8');

/** The YAML frontmatter as simple `key: value` pairs (single-line values only). */
function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(m, 'file starts with a --- frontmatter block');
  const out = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

const ALLOWED_TOOLS = ['Read', 'Grep', 'Glob', 'mcp__jira__jira_get_issue'];

describe('test-designer agent (rule 45, T5)', () => {
  const fm = frontmatter(read('.claude/agents/test-designer.md'));

  it('has a name, a description and a supported model value', () => {
    assert.equal(fm.name, 'test-designer');
    assert.ok(fm.description && fm.description.length > 20);
    assert.ok(['inherit', 'sonnet', 'opus', 'haiku'].includes(fm.model), `model ${fm.model}`);
  });

  it('lists its tools explicitly (no tools line would mean every tool)', () => {
    assert.ok(fm.tools, 'tools line present');
  });

  it('has exactly the read tools and the one Jira read tool', () => {
    const tools = fm.tools.split(',').map((t) => t.trim());
    assert.deepEqual([...tools].sort(), [...ALLOWED_TOOLS].sort());
  });

  it('has no write, shell, web, delegation, browser, database or Jira search tool', () => {
    const forbidden =
      /\b(Write|Edit|MultiEdit|NotebookEdit|Bash|WebFetch|WebSearch|Agent|Task)\b|mcp__(playwright|postgres)__|jira_(search|create|update|delete|add|transition)/;
    assert.ok(!forbidden.test(fm.tools), fm.tools);
  });
});

describe('test-design commands', () => {
  for (const name of ['design-tests', 'cover']) {
    it(`/${name} has a description and grants no extra tools`, () => {
      const fm = frontmatter(read(`.claude/commands/${name}.md`));
      assert.ok(fm.description);
      assert.ok(fm['argument-hint']);
      assert.equal(fm['allowed-tools'], undefined, 'no allowed-tools: normal permission prompts apply');
    });
  }

  it('/design-tests saves nothing without approval and only under test-design/designs/', () => {
    const body = read('.claude/commands/design-tests.md');
    assert.match(body, /Do not save anything/);
    assert.match(body, /test-design\/designs\//);
  });
});

describe('contract snapshot (rule 45, T7)', () => {
  // The JSON stays local and untracked: it holds the course demo account's example values
  // (CLAUDE.md, Teaching login). The README is committed; the hash check runs where the file exists.
  const SNAPSHOT = 'test-design/contract/openapi-dev-2026-12-23.json';

  it('README records a SHA-256 and a byte size', () => {
    const readme = read('test-design/contract/README.md');
    assert.match(readme, /SHA-256 `[0-9a-f]{64}`/);
    assert.match(readme, /Size \d+ bytes/);
  });

  it('matches the SHA-256 and size recorded in its README', (t) => {
    const file = path.join(REPO, SNAPSHOT);
    if (!fs.existsSync(file)) {
      t.skip(`${SNAPSHOT} is not in this checkout (kept local by design)`);
      return;
    }
    const readme = read('test-design/contract/README.md');
    const bytes = fs.readFileSync(file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), /SHA-256 `([0-9a-f]{64})`/.exec(readme)?.[1]);
    assert.equal(bytes.length, Number(/Size (\d+) bytes/.exec(readme)?.[1]));
  });

  // .gitignore is CRITICAL (G8): this proves the line that keeps snapshots out of commits.
  // `git check-ignore` reads the real .gitignore and works for files that do not exist.
  const ignored = (rel) => {
    const r = spawnSync('git', ['check-ignore', '--quiet', '--no-index', rel], { cwd: REPO });
    assert.ok(r.status === 0 || r.status === 1, `git check-ignore failed for ${rel}: ${r.stderr}`);
    return r.status === 0;
  };

  it('.gitignore keeps every snapshot JSON out of commits', () => {
    assert.ok(ignored(SNAPSHOT), SNAPSHOT);
    assert.ok(ignored('test-design/contract/openapi-dev-2099-01-01.json'), 'a future dated snapshot');
  });

  it('.gitignore still lets the contract README be committed', () => {
    assert.ok(!ignored('test-design/contract/README.md'));
  });
});
