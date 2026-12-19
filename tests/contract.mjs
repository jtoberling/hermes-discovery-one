// Contract + parity guard for the Discovery One dual-bundle ship.
// Fails (exit 1) when either bundle drifts from the documented invariants:
// base-path awareness, auth hygiene, CSS single-source, crumb levels,
// card frames, a11y hooks, english defaults, backend read-only discipline.
// Run: node tests/contract.mjs   (from repo root or tests/)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pj = readFileSync(join(root, 'desktop/plugin.js'), 'utf8');
const di = readFileSync(join(root, 'dashboard/dist/index.js'), 'utf8');
const css = readFileSync(join(root, 'dashboard/dist/style.css'), 'utf8');
const api = readFileSync(join(root, 'dashboard/plugin_api.py'), 'utf8');
const manifest = JSON.parse(readFileSync(join(root, 'dashboard/manifest.json'), 'utf8'));
const yaml = readFileSync(join(root, 'plugin.yaml'), 'utf8');

let fails = 0;
const ok = (cond, label) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) fails++; };

// --- 1. base-path awareness (the bug class that killed the domain view once) ---
ok(pj.includes('__HERMES_BASE_PATH__'), 'plugin.js: BASE base-path aware');
ok(di.includes('__HERMES_BASE_PATH__'), 'dist: BASE base-path aware');

// --- 2. auth hygiene: no token scraping, no hand-built auth headers ---
ok(!pj.includes('sessionStorage') && !di.includes('sessionStorage'), 'nincs session-storage scan seelyik bundleben');
ok(!/headers\[['"]Authorization/.test(pj + di), 'nincs kezzel epit Authorization header');
ok(pj.includes('ctx.rest') || pj.includes('D1REST'), 'plugin.js: ctx.rest authenticated door');
ok(di.includes('SDK.fetchJSON'), 'dist: SDK.fetchJSON authenticated client');

// --- 3. CSS single source: D1_CSS === style.css (whitespace-normalized) ---
const m = pj.match(/const D1_CSS = ("(?:\\.|[^"\\])*")/);
ok(!!m, 'plugin.js: D1_CSS literal found');
if (m) {
  const inline = JSON.parse(m[1]);
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  ok(norm(inline) === norm(css), 'D1_CSS es style.css azonos tartalom (single source)');
}

// --- 4. breadcrumb level buttons + a11y in both bundles ---
ok(/mc-crumb lvl/.test(pj) && /mc-crumb lvl/.test(di), 'crumb lvl osztalyok mindket bundleben');
ok(pj.includes('"aria-current": "page"') && di.includes('"aria-current": "page"'), 'aria-current a jelenlegi crumb-on');
ok(css.includes('.mc-crumb:focus-visible'), 'focus-visible stilus a gomb-crumbokra');
ok(/\.mc-crumb\.lvl0\{/.test(css) && /\.mc-crumb\.lvl3\{/.test(css), 'per-level szinek (lvl0..lvl3) a CSS-ben');

// --- 5. card frame in dark theme ---
ok(/\.mc-card\{[^}]*color-mix/.test(css), '.mc-card: kontras keret (color-mix)');
ok(/\.mc-card\{[^}]*box-shadow/.test(css), '.mc-card: finom arnyek');

// --- 6. english defaults (review requirement) ---
ok(pj.includes("' open'") && pj.includes("'quiet'"), 'chip english default (plugin.js)');
ok(!/nyitott|nyugodta/.test(pj + di + css), 'sehol magyar UI string nem maradt');

// --- 7. timeAgo semantics ---
ok(/Math\.floor\(Date\.now\(\) \/ 1000 - Number\(ts\)\)/.test(pj), 'plugin.js: floirja a KULONBSEGOT');
ok(/Math\.max\(0,/.test(di), 'dist: negativ clamp (oraelturas-biztos)');

// --- 8. backend read-only discipline ---
ok(!/execute\(\s*f["']/.test(api), 'nincs f-string SQL');
ok(api.includes('mode=ro'), 'SQLite mode=ro');
ok(!/\b(INSERT INTO|UPDATE \w+ SET|DELETE FROM)\b/.test(api), 'nincs iras SQL a backendben');
ok(/@router\.websocket\("\/events"\)/.test(api), '/events WS accelerator route letet');
ok((api.match(/@router\.get/g) || []).length >= 6, 'GET route-ok megvannak');
ok(/scope: str = Query\("window", pattern=/.test(api), 'scope pattern validalt');

// --- 9. version consistency ---
const v = manifest.version;
ok(v === '0.13.0', `manifest version (${v})`);
ok(yaml.includes(`version: ${v}`), 'plugin.yaml verzio egyezik');
ok(api.includes(`VERSION = "${v}"`), 'plugin_api VERSION egyezik');
ok(pj.includes(`v${v}`), 'plugin.js fejlec verzio egyezik');

console.log(fails ? `\n${fails} CONTRACT FAILURES` : '\nALL CONTRACT CHECKS PASSED');
process.exit(fails ? 1 : 0);
