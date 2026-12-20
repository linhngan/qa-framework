// Offline checks for the Week 3 T07 database scripts (rule 30, DB9). No network and no
// database: each run gets a clean environment, a copy of the scripts in a temporary root,
// and a fake psql on PATH that records what it was given and replays a canned answer.
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..');
const BASH = '/bin/bash';
const TABLES = [
  'articles',
  'cart_items',
  'carts',
  'categories',
  'comments',
  'coupons',
  'order_items',
  'orders',
  'payments',
  'product_variants',
  'products',
  'users',
];
const STORE = TABLES.filter((t) => !['articles', 'categories', 'comments', 'users'].includes(t));
// Fake connection values: never real, and each must stay out of every output.
const SECRET = { user: 'fake.user@x', pass: 'p:w%d/@?x', host: 'db.example.invalid', db: 'fake_db' };
const enc = encodeURIComponent;
const URL_OK = `postgresql://${enc(SECRET.user)}:${enc(SECRET.pass)}@${SECRET.host}:6543/${SECRET.db}?sslmode=require`;

const FAKE_PSQL = `#!/bin/bash
n=$(cat "$FAKE_DIR/count" 2>/dev/null || echo 0); n=$((n + 1)); echo "$n" > "$FAKE_DIR/count"
cat > "$FAKE_DIR/sql-$n"
printf '%s\\n' "$@" > "$FAKE_DIR/argv-$n"
env | grep -E '^(PG|STUDENT_DATABASE_URL)' | sort > "$FAKE_DIR/env-$n"
[ -f "$FAKE_DIR/out-$n" ] && cat "$FAKE_DIR/out-$n"
[ -f "$FAKE_DIR/err-$n" ] && cat "$FAKE_DIR/err-$n" >&2
exit "$(cat "$FAKE_DIR/exit-$n" 2>/dev/null || echo 0)"
`;

const rows = (list) => list.map((r) => r.join('\t')).join('\n') + '\n';

function fenceRows(over = {}) {
  const grant = (t) => (t === 'users' ? ['t', 't', 'f', 'f', 'f'] : ['t', 't', 't', 't', 'f']);
  return rows([
    ['F0', 't', 'codemify_sandbox', '2026-12-20T00:00:00Z'],
    ['F1', 'f', 'f', 'f', 'f', 'f'],
    ['F2', 't', 't'],
    ['F3', '0', '0', '0'],
    ['F4', 't', over.schemaCreate ?? 'f', 'f'],
    ...TABLES.map((t) => ['F5', t, ...(over[`F5:${t}`] ?? grant(t))]),
    ...TABLES.map((t) => ['F6', t, over[`F6:${t}`] ?? 't']),
    ...TABLES.map((t) => ['F7', t, over[`F7:${t}`] ?? 'f']),
  ]);
}

const SEED_COUNTS = {
  users: 4,
  categories: 4,
  articles: 7,
  comments: 4,
  products: 8,
  product_variants: 14,
  coupons: 3,
  carts: 0,
  cart_items: 0,
  orders: 0,
  order_items: 0,
  payments: 0,
};
const FKS = [
  'articles.author_id',
  'articles.category_id',
  'comments.article_id',
  'product_variants.product_id',
  'carts.user_id',
  'cart_items.cart_id',
  'cart_items.variant_id',
  'orders.user_id',
  'orders.cart_id',
  'order_items.order_id',
  'order_items.variant_id',
  'payments.order_id',
];
const seedFirst = (absent = []) =>
  rows([...TABLES.map((t) => ['S0', t, absent.includes(t) ? 'f' : 't']), ['T0', '2026-12-20T00:00:00Z']]);
// Store facts as the approved mapping would find them in the seed state. Fields:
// S4 word, matches, price; S5 key, variants, stock or count; S6 code, matches, kind, value,
// min_subtotal_cents, active, expired, usable.
const PRICES = {
  bottle: 1800,
  cap: 2000,
  hoodie: 4500,
  mug: 1200,
  notebook: 900,
  sticker: 600,
  tee: 2500,
  tote: 1500,
};
const S5_SEED = { 'hoodie.xl': ['1', '0'], 'bottle.all': ['2', '0'], others: ['11', '0'] };
const S6_SEED = {
  save10: ['1', 'percent', '10', '0', 't', 'f', 't'],
  welcome5: ['1', 'fixed', '500', '2500', 't', 'f', 't'],
  expired10: ['1', 'percent', '10', '0', 'f', 't', 'f'],
};
const factRows = ({ s4 = {}, s5 = {}, s6 = {}, absent = [] }) => [
  ...(absent.includes('products')
    ? []
    : Object.entries(PRICES).map(([w, p]) => ['S4', w, ...(s4[w] ?? ['1', String(p)])])),
  ...(absent.includes('products') || absent.includes('product_variants')
    ? []
    : Object.entries(S5_SEED).map(([k, v]) => ['S5', k, ...(s5[k] ?? v)])),
  ...(absent.includes('coupons') ? [] : Object.entries(S6_SEED).map(([c, v]) => ['S6', c, ...(s6[c] ?? v)])),
];
const seedSecond = ({ counts = {}, orphans = {}, absent = [], s4, s5, s6 } = {}) =>
  rows([
    ...factRows({ s4, s5, s6, absent }),
    ...TABLES.filter((t) => !absent.includes(t)).map((t) => ['S1', t, String(counts[t] ?? SEED_COUNTS[t])]),
    ['S2', 'draft', '1'],
    ['S2', 'published', '6'],
    ['S2other', '0'],
    ...FKS.filter((fk) => !absent.some((t) => fk.startsWith(`${t}.`))).map((fk) => [
      'S3',
      fk,
      String(orphans[fk] ?? 0),
    ]),
    ['T1', '2026-12-20T00:00:01Z'],
  ]);

let FIXTURE_ROOT;
before(() => {
  FIXTURE_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-db-scripts-'));
});

/** A fresh root with the scripts, the real baseline note and a fake psql. */
function setup({ envFile, facts, psql = true, calls = [] } = {}) {
  const root = fs.mkdtempSync(path.join(FIXTURE_ROOT, 'run-'));
  fs.mkdirSync(path.join(root, 'scripts'));
  for (const f of ['db-lib.sh', 'verify-student-fence.sh', 'seed-integrity.sh']) {
    fs.copyFileSync(path.join(REPO, 'scripts', f), path.join(root, 'scripts', f));
  }
  const factsDir = path.join(root, 'vault/sources/database');
  fs.mkdirSync(factsDir, { recursive: true });
  const realFacts = fs.readFileSync(path.join(REPO, 'vault/sources/database/starting-data.md'), 'utf8');
  fs.writeFileSync(path.join(factsDir, 'starting-data.md'), facts ?? realFacts);
  if (envFile !== undefined) fs.writeFileSync(path.join(root, '.env'), envFile);
  const bin = path.join(root, 'bin');
  const fake = path.join(root, 'fake');
  fs.mkdirSync(bin);
  fs.mkdirSync(fake);
  if (psql) fs.writeFileSync(path.join(bin, 'psql'), FAKE_PSQL, { mode: 0o755 });
  calls.forEach((c, i) => {
    const n = i + 1;
    if (c.out !== undefined) fs.writeFileSync(path.join(fake, `out-${n}`), c.out);
    if (c.err !== undefined) fs.writeFileSync(path.join(fake, `err-${n}`), c.err);
    if (c.exit !== undefined) fs.writeFileSync(path.join(fake, `exit-${n}`), String(c.exit));
  });
  return { root, bin, fake };
}

function run(script, ctx, extraEnv = {}) {
  const env = {
    PATH: `${ctx.bin}:/usr/bin:/bin`,
    HOME: ctx.root,
    TMPDIR: ctx.fake,
    FAKE_DIR: ctx.fake,
    ...extraEnv,
  };
  const r = spawnSync(BASH, [path.join(ctx.root, 'scripts', script)], { env, encoding: 'utf8', timeout: 20000 });
  const all = r.stdout + r.stderr;
  for (const v of [...Object.values(SECRET), URL_OK, enc(SECRET.pass)]) {
    assert.ok(!all.includes(v), `output must not contain a connection value (${script})`);
  }
  const read = (name) => {
    const f = path.join(ctx.fake, name);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };
  return { code: r.status, out: r.stdout, err: r.stderr, read };
}

const lines = (out, kind) => out.split('\n').filter((l) => l.startsWith(`${kind}\t`));
const summary = (out) => out.split('\n').find((l) => l.startsWith('SUMMARY\t'));

describe('db scripts: Bash runtime', () => {
  it('runs under /bin/bash', () => {
    const r = spawnSync(BASH, ['--version'], { encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /GNU bash, version \d/);
  });

  it('both scripts parse without running (bash -n)', () => {
    for (const f of ['db-lib.sh', 'verify-student-fence.sh', 'seed-integrity.sh']) {
      const r = spawnSync(BASH, ['-n', path.join(REPO, 'scripts', f)], { encoding: 'utf8' });
      assert.equal(r.status, 0, `${f}: ${r.stderr}`);
    }
  });
});

describe('db scripts: configuration (exit 4, no connection attempt)', () => {
  it('no STUDENT_DATABASE_URL in the environment or .env', () => {
    const ctx = setup();
    const r = run('verify-student-fence.sh', ctx);
    assert.equal(r.code, 4);
    assert.match(r.out, /ERROR\tclass=config\treason=STUDENT_DATABASE_URL is not set/);
    assert.equal(r.read('count'), null, 'psql must not be called');
  });

  it('.env without that key, only other keys', () => {
    const ctx = setup({ envFile: `DATABASE_URI=${URL_OK}\nOTHER=1\n` });
    const r = run('verify-student-fence.sh', ctx);
    assert.equal(r.code, 4);
    assert.equal(r.read('count'), null);
  });

  for (const [name, url, reason] of [
    ['wrong scheme', `mysql://u:p@${SECRET.host}/x`, /does not start with postgresql/],
    [
      'invalid percent-encoding',
      `postgresql://u:p%zz@${SECRET.host}/x`,
      /invalid percent-encoding in the URL password/,
    ],
    ['encoded NUL', `postgresql://u:p%00@${SECRET.host}/x`, /control character in the URL password/],
    ['non-numeric port', `postgresql://u:p@${SECRET.host}:port/x`, /port is not a number/],
    ['no host', 'postgresql://u:p@/x', /has no host/],
    ['IPv6 host', 'postgresql://u:p@[::1]:5432/x', /IPv6/],
    ['several hosts', `postgresql://u:p@${SECRET.host},b.invalid/x`, /more than one host/],
    [
      'unsupported option',
      `postgresql://u:p@${SECRET.host}/x?options=-c%20a`,
      /unsupported connection option: options/,
    ],
    ['bad sslmode', `postgresql://u:p@${SECRET.host}/x?sslmode=maybe`, /unsupported sslmode/],
  ]) {
    it(`malformed URL: ${name}`, () => {
      const ctx = setup();
      const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: url });
      assert.equal(r.code, 4, r.out);
      assert.match(r.out, reason);
      assert.equal(r.read('count'), null);
      assert.ok(!r.out.includes(url));
    });
  }

  it('psql missing from PATH', (t) => {
    if (fs.existsSync('/usr/bin/psql') || fs.existsSync('/bin/psql'))
      return t.skip('a system psql is on /usr/bin or /bin');
    const ctx = setup({ psql: false });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 4);
    assert.match(r.out, /psql is not on PATH/);
  });

  it('seed: a missing, repeated, malformed or unknown fact, or a wrong kind, stops before connecting', () => {
    const block = (body) => `# x\n\n\`\`\`seed-facts\n${body}\`\`\`\n`;
    for (const [facts, reason] of [
      ['# no block\n', /exactly one closed seed-facts block/],
      [block('count.users\t4\tdrift\n') + block(''), /exactly one closed/],
      ['```seed-facts\ncount.users\t4\tdrift\n', /exactly one closed/],
      [block('count.users 4 drift\n'), /malformed line 1/],
      [block('count.users\tfour\tdrift\n'), /count count.users must be a drift number/],
      [block('count.unknown\t1\tdrift\n'), /unknown key count.unknown/],
      [block('count.users\t4\tdrift\ncount.users\t5\tdrift\n'), /repeated key count.users/],
      [block('count.users\t4\tfixed\n'), /count count.users must be a drift number/],
      [block('price.tee\t2500\tdrift\n'), /fact price.tee must be a fixed number/],
      [block('price.tee\tcheap\tfixed\n'), /fact price.tee must be a fixed number/],
      [block("price.tee';drop\t1\tfixed\n"), /malformed line 1/],
      [block('coupon.save10.kind\tpercentage\tfixed\n'), /must be fixed percent or fixed/],
      [block('coupon.save10.usable\ttrue\tfixed\n'), /must be fixed yes or no/],
      [block('soldout.others.extra.x\t0\tfixed\n'), /unknown key soldout.others.extra.x/],
      [block('coupon.save10.colour\tred\tfixed\n'), /unknown key coupon.save10.colour/],
    ]) {
      const ctx = setup({ facts });
      const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
      assert.equal(r.code, 4, r.out);
      assert.match(r.out, reason);
      assert.equal(r.read('count'), null);
    }
  });
});

describe('db scripts: connection settings', () => {
  it('splits the URL into libpq variables; the URL is on no command line and not passed on', () => {
    const ctx = setup({ calls: [{ out: fenceRows() }] });
    run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    const env = ctx && fs.readFileSync(path.join(ctx.fake, 'env-1'), 'utf8');
    assert.match(env, new RegExp(`^PGHOST=${SECRET.host.replace(/\./g, '\\.')}$`, 'm'));
    assert.match(env, /^PGPORT=6543$/m);
    assert.match(env, /^PGDATABASE=fake_db$/m);
    assert.match(env, /^PGSSLMODE=require$/m);
    assert.match(env, /^PGCONNECT_TIMEOUT=10$/m);
    assert.match(env, /^PGOPTIONS=-c default_transaction_read_only=on -c statement_timeout=30000$/m);
    assert.ok(env.includes(`PGUSER=${SECRET.user}\n`), 'user decoded');
    assert.ok(env.includes(`PGPASSWORD=${SECRET.pass}\n`), 'password decoded');
    assert.ok(!/^STUDENT_DATABASE_URL=/m.test(env), 'the URL is not passed to psql');
    const argv = fs.readFileSync(path.join(ctx.fake, 'argv-1'), 'utf8');
    for (const v of [...Object.values(SECRET), URL_OK]) assert.ok(!argv.includes(v));
    assert.match(argv, /^-w$/m, 'never prompts for a password');
    assert.match(argv, /^ON_ERROR_STOP=1$/m);
  });

  it('.env fallback reads only STUDENT_DATABASE_URL, with quotes and Windows line endings', () => {
    const envFile = `DATABASE_URI=postgresql://other:other@other.invalid/o\r\nexport STUDENT_DATABASE_URL="${URL_OK}"\r\nX=1\r\n`;
    const ctx = setup({ envFile, calls: [{ out: fenceRows() }] });
    const r = run('verify-student-fence.sh', ctx);
    assert.match(r.out, /STUDENT_DATABASE_URL from \.env/);
    const env = fs.readFileSync(path.join(ctx.fake, 'env-1'), 'utf8');
    assert.ok(env.includes(`PGPASSWORD=${SECRET.pass}\n`));
    assert.ok(!env.includes('other'), 'no other key from .env is used');
    assert.ok(!env.includes('\r'));
  });

  it('the environment value wins over .env', () => {
    const ctx = setup({
      envFile: 'STUDENT_DATABASE_URL=postgresql://e:e@env-file.invalid/e\n',
      calls: [{ out: fenceRows() }],
    });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.match(r.out, /STUDENT_DATABASE_URL from environment/);
    assert.match(fs.readFileSync(path.join(ctx.fake, 'env-1'), 'utf8'), /^PGHOST=db\.example\.invalid$/m);
  });

  it('inherited PG variables are cleared before connecting', () => {
    const ctx = setup({ calls: [{ out: fenceRows() }] });
    run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK, PGSERVICE: 'x', PGHOSTADDR: '10.0.0.1' });
    const env = fs.readFileSync(path.join(ctx.fake, 'env-1'), 'utf8');
    assert.ok(!/^PGSERVICE=|^PGHOSTADDR=/m.test(env));
  });
});

describe('db scripts: the SQL sent is read-only', () => {
  const WRITE =
    /^\s*(INSERT|UPDATE|DELETE|MERGE|ALTER|DROP|CREATE|TRUNCATE|GRANT|REVOKE|COPY|VACUUM|ANALYZE|PREPARE|SET\s+ROLE|RESET|COMMIT)\b/im;
  it('fence: one transaction opened READ ONLY and rolled back, no write statement', () => {
    const ctx = setup({ calls: [{ out: fenceRows() }] });
    run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    const sql = fs.readFileSync(path.join(ctx.fake, 'sql-1'), 'utf8');
    assert.match(sql, /^BEGIN READ ONLY;/);
    assert.match(sql, /ROLLBACK;\s*$/);
    assert.ok(!WRITE.test(sql.split(';').join(';\n')));
    assert.ok(!/SELECT \*/i.test(sql));
  });

  it('seed: both sessions READ ONLY, counts only, no users column read', () => {
    const ctx = setup({ calls: [{ out: seedFirst() }, { out: seedSecond() }] });
    run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    for (const n of [1, 2]) {
      const sql = fs.readFileSync(path.join(ctx.fake, `sql-${n}`), 'utf8');
      assert.match(sql, /^BEGIN READ ONLY;/);
      assert.match(sql, /ROLLBACK;\s*$/);
      assert.ok(!WRITE.test(sql.split(';').join(';\n')));
      assert.ok(!/SELECT \*/i.test(sql));
      assert.ok(!/users\.(?!id\b)\w+|\bu\.\w+/.test(sql), 'no users column besides id');
    }
  });
});

describe('db scripts: failures are told apart', () => {
  it('connection failure: exit 2 with a reason, psql error text not shown', () => {
    const err = `psql: error: connection to server at "${SECRET.host}" (192.0.2.1), port 6543 failed: FATAL:  password authentication failed for user "${SECRET.user}"\n`;
    const ctx = setup({ calls: [{ exit: 2, err }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 2);
    assert.match(r.out, /ERROR\tclass=connection\treason=authentication-failed/);
    assert.ok(!r.out.includes('192.0.2.1'));
  });

  it('connection timeout: exit 2, reason timeout', () => {
    const ctx = setup({ calls: [{ exit: 2, err: 'psql: error: SSL SYSCALL error: Operation timed out\n' }] });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 2);
    assert.match(r.out, /class=connection\treason=timeout/);
  });

  it('SQL syntax error: exit 3, class sql', () => {
    const ctx = setup({ calls: [{ exit: 3, err: 'psql:<stdin>:2: ERROR:  syntax error at or near "SELEC"\n' }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 3);
    assert.match(r.out, /ERROR\tclass=sql\treason=syntax-error/);
  });

  it('permission denied on a read: exit 1, class permission-mismatch', () => {
    const ctx = setup({
      calls: [{ out: seedFirst() }, { exit: 3, err: 'ERROR:  permission denied for table users\n' }],
    });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.match(r.out, /class=permission-mismatch\treason=permission-denied/);
  });

  for (const [name, out, reason] of [
    ['empty answer', '', /row F0 {2}is missing/],
    ['a row missing', fenceRows().replace(/^F3\t.*\n/m, ''), /row F3 {2}is missing/],
    ['a repeated row', fenceRows() + 'F1\tf\tf\tf\tf\tf\n', /row F1 {2}is missing or repeated/],
    ['not a boolean', fenceRows().replace(/^F1\tf/m, 'F1\tyes'), /field 2 is not a boolean/],
    ['not a count', fenceRows().replace(/^F3\t0/m, 'F3\tmany'), /field 2 is not a count/],
  ]) {
    it(`unreadable response (${name}): exit 3, class malformed-response`, () => {
      const ctx = setup({ calls: [{ out }] });
      const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
      assert.equal(r.code, 3, r.out);
      assert.match(r.out, /ERROR\tclass=malformed-response/);
      assert.match(r.out, reason);
    });
  }
});

describe('db scripts: fence results', () => {
  it('matrix as issued: every check passes, including the two confirmed DB5 readings (exit 0)', () => {
    const ctx = setup({ calls: [{ out: fenceRows() }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 0, r.out);
    assert.equal(lines(r.out, 'FAIL').length, 0);
    assert.equal(lines(r.out, 'UNVERIFIED').length, 0);
    // 2 attributes + 1 membership + 3 ownership + 1 schema CREATE + 60 table grants
    // + 12 sequences + 12 ALTER checks.
    assert.equal(lines(r.out, 'PASS').length, 91);
    assert.match(r.out, /PASS\tTC-DB-037\tusers\.INSERT\texpected=t\tobserved=t/, 'users INSERT is allowed');
    assert.match(r.out, /PASS\tTC-DB-037\tusers\.UPDATE\texpected=f\tobserved=f/);
    assert.match(r.out, /PASS\tTC-DB-035\tschema\.public\.CREATE\texpected=f\tobserved=f/);
    assert.match(r.out, /^# evidence: grants-only/m);
    assert.match(summary(r.out), /exit=0$/);
  });

  it('confirmed readings: CREATE on the schema or a sequence without USAGE fails', () => {
    const ctx = setup({ calls: [{ out: fenceRows({ schemaCreate: 't', 'F6:orders': 'f' }) }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.deepEqual(lines(r.out, 'FAIL'), [
      'FAIL\tTC-DB-035\tschema.public.CREATE\texpected=f\tobserved=t\tclass=permission-mismatch',
      'FAIL\tTC-DB-038\torders_id_seq.USAGE\texpected=t\tobserved=f\tclass=permission-mismatch',
    ]);
  });

  it('a reading set back to unconfirmed reports UNVERIFIED, never PASS (exit 5)', () => {
    const ctx = setup({ calls: [{ out: fenceRows() }] });
    const f = path.join(ctx.root, 'scripts', 'verify-student-fence.sh');
    const src = fs.readFileSync(f, 'utf8');
    const changed = src
      .replace('READING_SEQUENCES_CONFIRMED=yes', 'READING_SEQUENCES_CONFIRMED=no')
      .replace('READING_STRUCTURE_CONFIRMED=yes', 'READING_STRUCTURE_CONFIRMED=no');
    assert.notEqual(changed, src);
    fs.writeFileSync(f, changed);
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 5, r.out);
    assert.equal(lines(r.out, 'PASS').length, 78);
    assert.equal(lines(r.out, 'UNVERIFIED').length, 13);
    assert.ok(lines(r.out, 'UNVERIFIED').every((l) => l.endsWith('reason=DB5-reading-not-confirmed')));
  });

  it('users UPDATE granted: FAIL permission-mismatch, exit 1 even with unverified checks', () => {
    const ctx = setup({ calls: [{ out: fenceRows({ 'F5:users': ['t', 't', 't', 'f', 'f'] }) }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.deepEqual(lines(r.out, 'FAIL'), [
      'FAIL\tTC-DB-037\tusers.UPDATE\texpected=f\tobserved=t\tclass=permission-mismatch',
    ]);
  });

  it('users INSERT not granted is a mismatch too (the issued group allows it)', () => {
    const ctx = setup({ calls: [{ out: fenceRows({ 'F5:users': ['t', 'f', 'f', 'f', 'f'] }) }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.match(r.out, /FAIL\tTC-DB-037\tusers\.INSERT\texpected=t\tobserved=f/);
  });

  it('guided ALTER check: owning a table fails TC-DB-032', () => {
    const ctx = setup({ calls: [{ out: fenceRows({ 'F7:products': 't' }) }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.match(r.out, /FAIL\tTC-DB-032\tproducts\.ALTER-via-ownership\texpected=f\tobserved=t/);
  });

  it('a missing table is reported as object-missing, not as a pass', () => {
    const ctx = setup({ calls: [{ out: fenceRows({ 'F5:coupons': ['', '', '', '', ''] }) }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.equal(lines(r.out, 'FAIL').filter((l) => l.includes('class=object-missing')).length, 5);
  });

  it('the role name is not printed', () => {
    const ctx = setup({ calls: [{ out: fenceRows() }] });
    const r = run('verify-student-fence.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.match(r.out, /RECORD\tF0\tidentity\tcurrent_user=session_user:t/);
    assert.ok(!/current_user=student|user=student/.test(r.out));
  });
});

describe('db scripts: seed results', () => {
  it('seed values: counts, orphans and store facts all pass (exit 0)', () => {
    const ctx = setup({ calls: [{ out: seedFirst() }, { out: seedSecond() }] });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 0, r.out);
    // 12 table counts + 2 status counts + 12 foreign keys + 19 store facts.
    assert.equal(lines(r.out, 'PASS').length, 45);
    assert.equal(lines(r.out, 'PASS').filter((l) => l.startsWith('PASS\tTC-SDB-002\t')).length, 19);
    assert.equal(lines(r.out, 'UNVERIFIED').length, 0);
    // Not in the baseline, recorded only: SAVE10 min and active, WELCOME5 active, EXPIRED10 kind,
    // value, min and active; plus the other-status article count.
    assert.equal(lines(r.out, 'RECORD').length, 8);
    assert.match(r.out, /PASS\tTC-SDB-002\tprice\.tee\texpected=2500\tobserved=2500/);
    assert.match(r.out, /PASS\tTC-SDB-002\tcoupon\.welcome5\.min_subtotal_cents\texpected=2500\tobserved=2500/);
    assert.match(r.out, /PASS\tTC-SDB-002\tcoupon\.expired10\.expired\texpected=yes\tobserved=yes/);
    assert.match(r.out, /^# counted_at=2026-12-20T00:00:01Z$/m);
  });

  it('a shared count that differs is DIFF (data-drift), not a failure', () => {
    const ctx = setup({ calls: [{ out: seedFirst() }, { out: seedSecond({ counts: { users: 6, comments: 11 } }) }] });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 0);
    assert.equal(lines(r.out, 'FAIL').length, 0);
    assert.deepEqual(
      lines(r.out, 'DIFF').map((l) => l.split('\t').slice(1, 5).join(' ')),
      ['TC-DB-001 count.comments expected=4 observed=11', 'TC-DB-001 count.users expected=4 observed=6'],
    );
    assert.ok(lines(r.out, 'DIFF').every((l) => /\tclass=data-drift\tat=2026-12-20T00:00:01Z$/.test(l)));
  });

  it('an orphaned row is a data mismatch: FAIL, exit 1', () => {
    const ctx = setup({
      calls: [{ out: seedFirst() }, { out: seedSecond({ orphans: { 'order_items.order_id': 2 } }) }],
    });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.match(
      r.out,
      /FAIL\tTC-SDB-003\torphans\.order_items\.order_id\texpected=0\tobserved=2\tclass=data-mismatch/,
    );
  });

  it('a missing table fails, and its counts are unverified rather than an SQL error', () => {
    const ctx = setup({ calls: [{ out: seedFirst(['coupons']) }, { out: seedSecond({ absent: ['coupons'] }) }] });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 1);
    assert.match(r.out, /FAIL\tTC-SDB-001\ttable\.coupons\texpected=present\tobserved=absent/);
    assert.match(r.out, /UNVERIFIED\tTC-SDB-001\tcount\.coupons\treason=table-absent/);
    const sql = fs.readFileSync(path.join(ctx.fake, 'sql-2'), 'utf8');
    assert.ok(!sql.includes('public.coupons'));
  });

  it('a count missing from the baseline block is unverified, not a pass', () => {
    const real = fs.readFileSync(path.join(REPO, 'vault/sources/database/starting-data.md'), 'utf8');
    const facts = real.replace(/^count\.payments\t0\tdrift\n/m, '');
    assert.notEqual(facts, real);
    const ctx = setup({ facts, calls: [{ out: seedFirst() }, { out: seedSecond() }] });
    const r = run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    assert.equal(r.code, 5);
    assert.match(r.out, /UNVERIFIED\tTC-SDB-001\tcount\.payments\texpected=none\tobserved=0\treason=no-baseline-value/);
  });

  const seedRun = (opts) => {
    const ctx = setup({ calls: [{ out: seedFirst() }, { out: seedSecond(opts) }] });
    return run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
  };
  const failsOf = (out) => lines(out, 'FAIL').map((l) => l.split('\t').slice(1).join(' '));

  it('a changed price is a data mismatch on shared data: FAIL, exit 1', () => {
    const r = seedRun({ s4: { tee: ['1', '2400'] } });
    assert.equal(r.code, 1);
    assert.deepEqual(failsOf(r.out), [
      'TC-SDB-002 price.tee expected=2500 observed=2400 kind=fixed class=data-mismatch note=shared-store-tables at=2026-12-20T00:00:01Z',
    ]);
  });

  it('a product word with no match or two matches is identity-not-found, not a data mismatch', () => {
    const r = seedRun({ s4: { sticker: ['0', ''], tee: ['2', '2500'] } });
    assert.equal(r.code, 1);
    assert.deepEqual(failsOf(r.out), [
      'TC-SDB-002 price.sticker expected=matches:1 observed=matches:0 class=identity-not-found',
      'TC-SDB-002 price.tee expected=matches:1 observed=matches:2 class=identity-not-found',
    ]);
  });

  it('when the hoodie is not identified, its sold-out check and the "others" check are unverified', () => {
    const r = seedRun({ s4: { hoodie: ['2', '4500'] } });
    assert.equal(r.code, 1);
    assert.match(r.out, /UNVERIFIED\tTC-SDB-002\tsoldout\.hoodie\.xl\treason=product-not-identified/);
    assert.match(r.out, /UNVERIFIED\tTC-SDB-002\tsoldout\.others\treason=sold-out-items-not-identified/);
  });

  it('sold-out checks: XL in stock, a bottle variant in stock, another variant sold out', () => {
    const r = seedRun({ s5: { 'hoodie.xl': ['1', '3'], 'bottle.all': ['2', '1'], others: ['11', '1'] } });
    assert.equal(r.code, 1);
    assert.deepEqual(
      failsOf(r.out).map((l) => l.split(' ').slice(0, 5).join(' ')),
      [
        'TC-SDB-002 soldout.hoodie.xl expected=0 observed=3 measure=stock',
        'TC-SDB-002 soldout.bottle.all expected=0 observed=1 measure=in-stock-variants-of-2',
        'TC-SDB-002 soldout.others expected=0 observed=1 measure=sold-out-of-11-other-variants',
      ],
    );
  });

  it('no XL variant, or a bottle with no variants, is identity-not-found', () => {
    const r = seedRun({ s5: { 'hoodie.xl': ['0', '0'], 'bottle.all': ['0', '0'] } });
    assert.equal(r.code, 1);
    assert.match(
      r.out,
      /FAIL\tTC-SDB-002\tsoldout\.hoodie\.xl\texpected=matches:1\tobserved=matches:0\tclass=identity-not-found/,
    );
    assert.match(r.out, /FAIL\tTC-SDB-002\tsoldout\.bottle\.all\texpected=variants:1\+\tobserved=variants:0/);
    assert.match(r.out, /UNVERIFIED\tTC-SDB-002\tsoldout\.others/);
  });

  it('coupons: not expired, not usable, wrong kind, or missing are told apart', () => {
    const r = seedRun({
      s6: {
        expired10: ['1', 'percent', '10', '0', 'f', 'f', 'f'],
        welcome5: ['1', 'percent', '500', '2500', 'f', 'f', 'f'],
        save10: ['0', '', '0', '0', 'f', 'f', 'f'],
      },
    });
    assert.equal(r.code, 1);
    assert.deepEqual(
      failsOf(r.out).map((l) => l.split(' ').slice(0, 4).join(' ')),
      [
        'TC-SDB-002 coupon.save10 expected=matches:1 observed=matches:0',
        'TC-SDB-002 coupon.welcome5.kind expected=fixed observed=percent',
        'TC-SDB-002 coupon.welcome5.usable expected=yes observed=no',
        'TC-SDB-002 coupon.expired10.expired expected=yes observed=no',
      ],
    );
  });

  it('a malformed fact row is an unreadable response (exit 3)', () => {
    const r = seedRun({ s6: { save10: ['1', 'percent', 'ten', '0', 't', 'f', 't'] } });
    assert.equal(r.code, 3);
    assert.match(r.out, /ERROR\tclass=malformed-response\treason=row S6 save10 field 5 is not a number/);
  });

  it('fact SQL: names, labels and codes only find the row and are never returned', () => {
    const ctx = setup({ calls: [{ out: seedFirst() }, { out: seedSecond() }] });
    run('seed-integrity.sh', ctx, { STUDENT_DATABASE_URL: URL_OK });
    const sql = fs.readFileSync(path.join(ctx.fake, 'sql-2'), 'utf8');
    assert.match(
      sql,
      /SELECT 'S4', w, count\(p\.id\), min\(p\.price_cents\) FROM unnest\(ARRAY\['bottle','cap','hoodie','mug','notebook','sticker','tee','tote'\]\)/,
    );
    assert.match(sql, /p\.name ~\* \(E'\\\\m' \|\| w \|\| E'\\\\M'\)/);
    assert.ok(!/SELECT[^;]*\b(p\.name|v\.label|c\.code)\b[^;]*\bFROM/.test(sql.replace(/WHERE[^;]*/g, '')));
    assert.ok(!/'others'\]|\\mothers/.test(sql), 'soldout.others is not a product word');
  });

  it('the script holds no expected count of its own', () => {
    const src = fs.readFileSync(path.join(REPO, 'scripts/seed-integrity.sh'), 'utf8');
    assert.ok(!/(users|products|variants|coupons)\s*=\s*\d/.test(src));
    assert.ok(!STORE.some((t) => new RegExp(`count\\.${t}\\s*=`).test(src)));
  });
});
