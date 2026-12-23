// SubagentStart / SubagentStop logger (Week 3 T08B). Appends one JSON line per event to
// .claude/fleet-log.txt (ignored by Git): logger time, event, agent_id, agent_type,
// session_id and the run label from .claude/fleet-run.txt (ignored; written by the main
// conversation before a launch). It never reads transcripts and never records prompts,
// replies or paths. It prints nothing (SubagentStart stdout would reach the subagent) and
// always exits 0, so a logger fault can never block or change an agent run (fails open).
import fs from 'node:fs';
import path from 'node:path';

const EVENTS = new Set(['SubagentStart', 'SubagentStop']);
const text = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 200 ? v : null);

function main() {
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  let input;
  try {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    return;
  }
  if (!input || typeof input !== 'object' || !EVENTS.has(input.hook_event_name)) return;

  let run = null;
  try {
    run = text(fs.readFileSync(path.join(root, '.claude/fleet-run.txt'), 'utf8').trim());
  } catch {
    // no run marker: run stays null
  }

  const line = {
    ts: new Date().toISOString(),
    event: input.hook_event_name,
    agent_id: text(input.agent_id),
    agent_type: text(input.agent_type),
    session_id: text(input.session_id),
    run,
  };
  fs.appendFileSync(path.join(root, '.claude/fleet-log.txt'), `${JSON.stringify(line)}\n`);
}

try {
  main();
} catch {
  // fail open: never block or alter a subagent
}
process.exit(0);
