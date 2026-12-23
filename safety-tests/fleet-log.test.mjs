// Isolated checks for .claude/hooks/fleet-log.mjs (Week 3 T08B). The logger runs in a
// temporary project folder with sample payloads: no agent, no browser, no network.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const LOGGER = path.join(REPO, '.claude/hooks/fleet-log.mjs');

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fleet-log-'));
  fs.mkdirSync(path.join(dir, '.claude'));
});

const run = (stdin) =>
  spawnSync(process.execPath, [LOGGER], {
    input: stdin,
    env: { PATH: process.env.PATH, CLAUDE_PROJECT_DIR: dir },
    encoding: 'utf8',
  });
const logPath = () => path.join(dir, '.claude/fleet-log.txt');
const lines = () =>
  fs.existsSync(logPath())
    ? fs
        .readFileSync(logPath(), 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

const start = {
  hook_event_name: 'SubagentStart',
  session_id: 'sess-1',
  agent_id: 'agent-a',
  agent_type: 'test-designer',
  cwd: '/x',
  transcript_path: '/private/main.jsonl',
};
const stop = {
  ...start,
  hook_event_name: 'SubagentStop',
  agent_transcript_path: '/private/agent-a.jsonl',
  last_assistant_message: 'SECRET-REPLY-TEXT',
  stop_hook_active: false,
};

describe('fleet-log hook', () => {
  it('appends one line per event with time, event, agent, session and run', () => {
    fs.writeFileSync(path.join(dir, '.claude/fleet-run.txt'), 'T08B-20261223-0000\n');
    for (const payload of [start, stop]) {
      const r = run(JSON.stringify(payload));
      assert.equal(r.status, 0);
      assert.equal(r.stdout, '', 'prints nothing (SubagentStart stdout would reach the subagent)');
    }
    const [a, b] = lines();
    assert.equal(lines().length, 2);
    for (const [line, event] of [
      [a, 'SubagentStart'],
      [b, 'SubagentStop'],
    ]) {
      assert.deepEqual(Object.keys(line), ['ts', 'event', 'agent_id', 'agent_type', 'session_id', 'run']);
      assert.match(line.ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      assert.equal(line.event, event);
      assert.equal(line.agent_id, 'agent-a');
      assert.equal(line.agent_type, 'test-designer');
      assert.equal(line.session_id, 'sess-1');
      assert.equal(line.run, 'T08B-20261223-0000');
    }
  });

  it('never records transcript paths, replies or other payload fields', () => {
    run(JSON.stringify(stop));
    const raw = fs.readFileSync(logPath(), 'utf8');
    for (const leak of ['SECRET-REPLY-TEXT', '/private/agent-a.jsonl', '/private/main.jsonl', '"cwd"']) {
      assert.ok(!raw.includes(leak), leak);
    }
  });

  it('only appends: earlier lines are kept', () => {
    fs.writeFileSync(logPath(), '{"earlier":true}\n');
    run(JSON.stringify(start));
    const raw = fs.readFileSync(logPath(), 'utf8').split('\n');
    assert.equal(raw[0], '{"earlier":true}');
    assert.equal(lines().length, 2);
  });

  it('records run null when no run marker exists', () => {
    run(JSON.stringify(start));
    assert.equal(lines()[0].run, null);
  });

  it('fails open: bad input exits 0, prints nothing and writes nothing', () => {
    for (const stdin of ['', 'not json', 'null', '[]', JSON.stringify({ hook_event_name: 'Stop' })]) {
      const r = run(stdin);
      assert.equal(r.status, 0, stdin);
      assert.equal(r.stdout, '', stdin);
    }
    assert.equal(lines().length, 0);
  });

  it('fails open when the log cannot be written', () => {
    fs.rmSync(path.join(dir, '.claude'), { recursive: true });
    const r = run(JSON.stringify(start));
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  });
});

describe('fleet-log runtime files are ignored by Git', () => {
  for (const rel of ['.claude/fleet-log.txt', '.claude/fleet-run.txt']) {
    it(rel, () => {
      const r = spawnSync('git', ['check-ignore', '--quiet', '--no-index', rel], { cwd: REPO });
      assert.equal(r.status, 0, `${rel} is ignored`);
    });
  }
});
