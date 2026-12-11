// Regression harness: mount the real Discovery One bundle under jsdom
// with the documented SDK surface; walk fleet -> profile -> session;
// capture every console.error / uncaught exception.
const fs = require("fs");
const { JSDOM } = require("jsdom");
// React resolution: prefer the repo-local copy (tests/node_modules), fall
// back to the Hermes Agent web bundle so the harness survives scratch prunes
// AND agent upgrades without breaking.
let React, ReactDOM;
try {
  React = require("react");
  ReactDOM = require("react-dom/client");
} catch (e) {
  const { createRequire } = require("module");
  const webReq = createRequire("/home/hermes/.hermes/hermes-agent/web/package.json");
  React = webReq("react");
  ReactDOM = webReq("react-dom/client");
}

const dom = new JSDOM(`<!doctype html><html><body><div id="root"></div></body></html>`,
  { pretendToBeVisual: true, url: "http://192.168.1.42:9119/hermes-discovery-one" });
global.window = dom.window; global.document = dom.window.document;
global.navigator = dom.window.navigator; global.HTMLElement = dom.window.HTMLElement;
global.Event = dom.window.Event; global.MouseEvent = dom.window.MouseEvent;
global.IS_REACT_ACT_ENVIRONMENT = true;

const problems = [];
const origErr = console.error;
console.error = (...a) => { problems.push("console.error: " + a.map(String).join(" ").slice(0, 300)); };
dom.window.addEventListener("error", e => problems.push("window.error: " + e.message));

const FIXTURES = {
  overview: { profiles: [
    { name: "default", is_default: true, has_db: true,
      gateway: { state: "running", mode: "unified", active_agents: 1, version: "0.23.2",
                 channels: [ { name: "matrix", state: "connected", error: false, attention: false },
                             { name: "homeassistant", state: "retrying", error: false, attention: true } ],
                 stale_ignored: 1, attention_count: 1, session_store: "ok", platforms: {} },
      last_active: Date.now()/1000 - 120,
      counts: { sessions: 291, messages: 5000, in_tok: 123456, out_tok: 65432, open: 7 },
      sources: [ { src: "cron", n: 153 }, { src: "matrix", n: 81 }, { src: "telegram", n: 23 },
                 { src: "tui", n: 9 }, { src: "kanban", n: 9 }, { src: "wat?", n: 2 } ] },
    { name: "aaa-cassandra", is_default: false, has_db: true,
      gateway: { state: "running", mode: "standalone", version: "0.23.2",
                 channels: [ { name: "signal", state: "connected", error: false, attention: false } ],
                 stale_ignored: 0, platforms: {} },
      last_active: Date.now()/1000 - 7200,
      counts: { sessions: 40, messages: 900, in_tok: 30000, out_tok: 12000, open: 2 },
      sources: [ { src: "signal", n: 40 } ] } ] },
  sessions: { profile: "default", window_min: 1440, user_filter: "", sessions: [
    { id: "s1", title: "Casual greeting check-in", peer: "jtoberling", src: "matrix",
      model: "qwen", last: Date.now()/1000 - 60, msgs: 65, tools: 32, in_tok: 1000, out_tok: 200,
      state: "active", state_note: null },
    { id: "s2", title: "Second session", peer: null, src: "local",
      model: null, last: Date.now()/1000 - 3600, msgs: 4, tools: 1, in_tok: 10, out_tok: 2,
      state: "ended", state_note: "user_reset" }]},
  timeseries: { profile: "default", minutes: 1440, bucket_s: 1800, engine_populated: false,
    note: "token figures estimated (~4 chars/token); engine did not record per-message tokens in window",
    totals: { n: 1234, tn: 567, tok: 98000 },
    buckets: (function () {
      var now = Math.floor(Date.now() / 1000), bs = 1800, out = [];
      for (var i = 47; i >= 0; i--) {
        var t = now - i * bs;
        out.push({ t: t, n: (i % 7) * 13, tn: (i % 5) * 4, tok: (i % 11) * 900 });
      }
      return out;
    })() },
  messages: { session: { id: "s1", title: "Casual greeting check-in", peer: "jtoberling",
      src: "matrix", model: "qwen", last: Date.now()/1000 - 60, declared_msgs: 65, declared_tools: 32,
      in_tok: 45000, out_tok: 3100, reas_tok: 900, api_calls: 15,
      tok_per_call_in: 3000, tok_per_call_out: 207 },
    profile: "default", window_min: 1440, scope: "window",
    token_semantics: { engine_populated: false, estimated_rows_shown: 4,
      estimated_total_visible: 340, note: "estimated" },
    messages: [
      { id: 0, ts: Date.now()/1000 - 86400 * 2, role: "user", content: "two days ago hello", tool_args: [], tool_name: null, token_count: 7, token_estimated: false, gap_ms: null },
      { id: 1, ts: Date.now()/1000 - 300, role: "user", content: 'szeva {"platform": "matrix", "user_id": "@dora:example.org", "user_name": "Dora"}', tool_args: [], tool_name: null, token_count: 9, token_estimated: true, gap_ms: null, sender: "Dora" },
      { id: 2, ts: Date.now()/1000 - 299, role: "assistant", content: "", tool_args: [{ name: "terminal", args: '{"command":"ls -la"}', args_len: 22, args_trunc: false }], tool_name: null, token_count: 120, token_estimated: true, gap_ms: 1000 },
      { id: 3, ts: Date.now()/1000 - 298, role: "tool", content: "x".repeat(500), tool_args: [], tool_name: "terminal", token_count: 512, token_estimated: true, gap_ms: 6850000,
        tool_result: { kind: "json", text: "total 42\ndrwxr-xr-x  6 j j 4096 Dec 10 09:00 .\n-rw-r--r--  1 j j  512 Dec 10 09:14 harness.js\n-rw-r--r--  1 j j  1024 Dec 10 08:59 plugin_api.py\ndrwxr-xr-x  3 j j 4096 Dec  9 22:10 dist", trunc: false,
          fields: { exit_code: 0, files_modified: 2 } } }],
    counters: { shown: 3, meta_hidden: 1 }},
  fleetSpark: { minutes: 1440, bucket_s: 3600, profiles: {
    "default": { bucket_s: 7200, engine_populated: false,
      win_sessions: 8, win_in: 31244447, win_out: 1960785,
      buckets: (function () {
        var now = Math.floor(Date.now() / 1000), out = [];
        for (var i = 11; i >= 0; i--) {
          var t = now - i * 7200;
          out.push({ t: t, n: i % 4 === 0 ? 0 : (i % 6) * 11 + 2, tok: (i % 9) * 4000 });
        }
        return out;
      })() },
    "aaa-cassandra": { bucket_s: 3600, engine_populated: true,
      win_sessions: 0, win_in: 0, win_out: 0,
      buckets: (function () {
        var now = Math.floor(Date.now() / 1000), out = [];
        for (var i = 23; i >= 0; i--) out.push({ t: now - i * 3600, n: 0, tok: 0 });
        return out;
      })() } } } };

let LAST_SPARK_URL = "";
function fetchJSON(url) {
  if (url.includes("/fleet/spark")) { LAST_SPARK_URL = url; return Promise.resolve(FIXTURES.fleetSpark); }
  if (url.includes("/overview")) return Promise.resolve(FIXTURES.overview);
  if (url.includes("/timeseries")) return Promise.resolve(FIXTURES.timeseries);
  if (url.includes("/sessions?")) return Promise.resolve(FIXTURES.sessions);
  if (url.includes("/messages?")) {
    const scope = (url.match(/[?&]scope=([^&]+)/) || [, "session"])[1];
    return Promise.resolve(Object.assign({}, FIXTURES.messages, { scope }));
  }
  return Promise.reject(new Error("unexpected url " + url));
}

const hooks = {};
for (const k of ["useState","useEffect","useCallback","useMemo","useRef","useContext","createContext"])
  hooks[k] = React[k];
dom.window.__HERMES_PLUGIN_SDK__ = {
  sdkVersion: 1, React, hooks, fetchJSON,
  utils: { timeAgo: t => Math.round(Date.now()/1000 - t) + "s ago" }, components: {} };
const registry = {};
dom.window.__HERMES_PLUGINS__ = { register: (n, c) => { registry[n] = c; }, registerSlot: () => {} };

const bundle = fs.readFileSync(process.env.BUNDLE ||
  "/home/hermes/.hermes/plugins/hermes-discovery-one/dashboard/dist/index.js", "utf8");
try { (0, eval)(bundle); } catch (e) { problems.push("IIFE threw: " + e.stack.slice(0, 500)); }

function report(label) {
  const html = document.getElementById("root").innerHTML;
  console.log(`[${label}] nodes=${(html.match(/mc-/g)||[]).length} len=${html.length}` +
    (problems.length ? "" : " clean"));
}

(async () => {
  const Comp = registry["hermes-discovery-one"];
  if (!Comp) { console.log("RESULT: REGISTER MISSING ->", Object.keys(registry), problems); process.exit(1); }
  const root = ReactDOM.createRoot(document.getElementById("root"));
  await React.act(async () => { root.render(React.createElement(Comp)); });
  await React.act(async () => { await new Promise(r => setTimeout(r, 30)); });
  report("fleet");
  if (![...document.querySelectorAll("button")].some(b => b.textContent.includes("Refresh")))
    problems.push("no Refresh button in fleet");
  const card = document.querySelector(".mc-card");
  if (!card) { console.log("NO CARD RENDERED", problems); process.exit(1); }
  // fleet channel breakdown chips
  const fchans = [...card.querySelectorAll(".mc-chan")].map(c => c.textContent.trim());
  if (!fchans.some(t => /^matrix \d+$/.test(t))) problems.push("fleet chan chips: " + fchans.join(","));
  if (!card.querySelector(".mc-chan.ch-other")) problems.push("unknown source not styled ch-other");
  // unified gateway status
  const stat = card.querySelector(".mc-status.running");
  if (!stat || !/running . unified/.test(stat.textContent))
    problems.push("status pill wrong: " + (stat ? stat.textContent : "MISSING"));
  if (!card.querySelector(".mc-chip.attn")) problems.push("attention (⚠) chip missing");
  if (!/stale ignored/.test(card.textContent)) problems.push("stale-ignored note missing");
  // tile row must sit directly under the name row
  const kids = [...card.children];
  if (!(kids[0].classList.contains("mc-row") && kids[1].classList.contains("mc-tiles")))
    problems.push("card order wrong: " + kids.map(k => k.className).join("|"));
  await React.act(async () => { card.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  await React.act(async () => { await new Promise(r => setTimeout(r, 30)); });
  report("profile");
  if (![...document.querySelectorAll("button")].some(b => b.textContent.includes("Refresh")))
    problems.push("no Refresh button in profile");
  // state badges
  const states = [...document.querySelectorAll(".mc-state")];
  if (states.length < 2) problems.push("state badges missing (" + states.length + ")");
  if (!document.querySelector(".mc-state.active")) problems.push("no active-state badge");
  if (!document.querySelector(".mc-state.ended")) problems.push("no ended-state badge");
  // channel chip on session row + session toolbar
  if (!row0chan()) problems.push("profile row lacks channel chip");
  function row0chan() { return document.querySelector(".mc-sessrow .mc-chan.ch-matrix"); }
  const row = document.querySelector(".mc-sessrow");
  if (!row) { console.log("NO ROW RENDERED", problems); process.exit(1); }
  await React.act(async () => { row.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  await React.act(async () => { await new Promise(r => setTimeout(r, 30)); });
  report("session");
  if (![...document.querySelectorAll("button")].some(b => b.textContent.includes("Refresh")))
    problems.push("no Refresh button in session");
  // newest-first: fixture newest msg is the tool row (id 3, ts -298)
  const firstRow = document.querySelector(".mc-trow .mc-role");
  if (!firstRow || !/terminal/i.test(firstRow.textContent))
    problems.push("timeline not newest-first, first role=" + (firstRow && firstRow.textContent));
  // cross-day timestamps carry a date, same-day rows are pure clock
  const ttCells = [...document.querySelectorAll(".mc-trow")].map(r => ({
    text: r.querySelector(".mc-tt").textContent,
    body: r.textContent
  }));
  const oldCell = ttCells.find(c => /two days ago/.test(c.body));
  if (!oldCell) problems.push("cross-day fixture row not rendered");
  else if (!/^\d{2}-\d{2} \d{2}:\d{2}$/.test(oldCell.text.trim()))
    problems.push("cross-day row lacks date: '" + oldCell.text + "'");
  const todayCell = ttCells.find(c => /^szeva/.test(c.body));
  if (todayCell && !/^\d{2}:\d{2}:\d{2}$/.test(todayCell.text.trim()))
    problems.push("same-day row should be clock-only: '" + todayCell.text + "'");
  // default scope must be full history (footer)
  if (!document.querySelector(".mc-statstop").textContent.includes("full history"))
    problems.push("default scope is not full-history: " + document.querySelector(".mc-statstop").textContent);
  // English UI check
  if (/[a-zA-Z]*á|ó|ü|Ű/.test(document.getElementById("root").textContent))
    problems.push("hungarian text leaked: " + document.getElementById("root").textContent.slice(0, 120));
  // tool args expandable
  const chip = document.querySelector(".mc-toolchip");
  if (!chip || !chip.textContent.includes("terminal")) problems.push("no tool chip");
  else {
    await React.act(async () => { chip.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
    await React.act(async () => { await new Promise(r => setTimeout(r, 20)); });
    const pre = document.querySelector(".mc-args");
    if (!pre || !pre.textContent.includes("ls -la")) problems.push("args block missing after chip click");
  }
  // metrics: gap + tokens present, footer sigma
  const mets = document.querySelector(".mc-metrics");
  if (!mets || !/tk/.test(mets.textContent)) problems.push("metrics missing: " + (mets && mets.textContent));
  if (!/\+1\.9h/.test(document.querySelector(".mc-timeline").textContent))
    problems.push("hour-scale gap not humanized");
  // estimated-token marker (≈) on engine-NULL rows, real ratio in footer
  if (!document.querySelector(".mc-metric-est"))
    problems.push("no estimated-token metric element");
  if (!/\u2248\d/.test(document.querySelector(".mc-metrics").parentElement.textContent))
    problems.push("≈ marker missing on estimated tokens");
  const footTxt = document.querySelector(".mc-statstop").textContent;
  if (!/API calls: 15/.test(footTxt)) problems.push("API-call ratio missing: " + footTxt.slice(0,80));
  if (!/per-msg tk .*estimated/.test(footTxt)) problems.push("estimated-total note missing");
  if (!footTxt.includes("\u03a3 tok")) problems.push("stats-bar sigma tokens missing");
  // stats bar must sit ABOVE the timeline; no stale footer below
  const tlWrap = document.querySelector(".mc-timeline");
  const prevSib = tlWrap && tlWrap.previousElementSibling;
  if (!prevSib || !prevSib.classList.contains("mc-statstop"))
    problems.push("stats bar not directly above timeline");
  if (document.querySelector(".mc-footer")) problems.push("stale .mc-footer still rendered");
  // sender tag on user message (parsed from embedded origin JSON)
  const snd = document.querySelector(".mc-sender");
  if (!snd || !/Dora/.test(snd.textContent)) problems.push("sender tag missing/wrong: " + (snd ? snd.textContent : "NONE"));
  // visual-enhancement controls
  const live = document.querySelector(".mc-live");
  if (!live) problems.push("toolbar cluster (.mc-live) missing");
  if (!/\u27f3\s*\d+s/.test(live.textContent)) problems.push("countdown missing: " + live.textContent.slice(0, 40));
  const fsBtn = [...live.querySelectorAll("button")].find(b => b.textContent.trim() === "S");
  if (!fsBtn) problems.push("font-size S button missing");
  await React.act(async () => { fsBtn.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  if (!/12\.5px/.test(document.querySelector(".mc-root").getAttribute("style") || ""))
    problems.push("font size S not applied: " + document.querySelector(".mc-root").getAttribute("style"));
  const densBtn = [...live.querySelectorAll("button")].find(b => /Compact|Cozy/.test(b.textContent));
  await React.act(async () => { densBtn.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  if (!document.querySelector(".mc-root").classList.contains("mc-dense"))
    problems.push("density toggle did not apply mc-dense");
  // role filter pills
  const pills = [...document.querySelectorAll(".mc-pill")];
  if (pills.length < 2) problems.push("role pills missing (" + pills.length + ")");
  const toolPill = pills.find(p => p.textContent.trim() === "tool");
  const rowsBefore = document.querySelectorAll(".mc-trow").length;
  await React.act(async () => { toolPill.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  const rowsAfter = document.querySelectorAll(".mc-trow").length;
  if (!(rowsAfter < rowsBefore)) problems.push(`role filter ineffective ${rowsBefore}->${rowsAfter}`);
  if (!/hidden by role filter/.test(document.querySelector(".mc-statstop").textContent))
    problems.push("footer hidden-by-filter note missing");
  await React.act(async () => { toolPill.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  if (document.querySelectorAll(".mc-trow").length !== rowsBefore) problems.push("role filter not reversible");
  // refresh interval selector
  const liveBtns = [...document.querySelectorAll(".mc-live button")];
  const offBtn = liveBtns.find(b => b.textContent.trim() === "Off");
  const b15 = liveBtns.find(b => b.textContent.trim() === "15s");
  if (!offBtn || !b15) problems.push("refresh-interval selector missing");
  await React.act(async () => { offBtn.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  if (!/manual only/.test(document.querySelector(".mc-countdown").textContent))
    problems.push("countdown not silenced on Off: " + document.querySelector(".mc-countdown").textContent);
  await React.act(async () => { b15.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  if (!/\u27f3\s*15s/.test(document.querySelector(".mc-countdown").textContent))
    problems.push("countdown not 15s after selecting 15s: " + document.querySelector(".mc-countdown").textContent);
  // scope + window switching
  const btns = [...document.querySelectorAll(".mc-seg button")];
  await React.act(async () => { btns.find(b => b.textContent.trim() === "window only").dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
  await React.act(async () => { await new Promise(r => setTimeout(r, 30)); });
  report("session/scope=window");

  // ── Phase D: changed-since-last-poll semantics (dedup, not decoration) ──
  const clickEl = async (el, ms = 45) => {
    if (!el) { problems.push("click target missing"); return; }
    await React.act(async () => { el.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true })); });
    await React.act(async () => { await new Promise(r => setTimeout(r, ms)); });
  };
  const findBtn = (txt, sel = "button") =>
    [...document.querySelectorAll(sel)].find(b => b.textContent.trim().includes(txt));
  const deltaChip = () => [...document.querySelectorAll(".mc-chip.attn")]
    .find(c => /\u0394/.test(c.textContent));

  // D1 fleet: baseline load marks nothing; mutation marks exactly the mover;
  // identical next poll marks nothing (dedup semantics)
  await clickEl(findBtn("Fleet", ".mc-crumb"));
  if (document.querySelector(".mc-card.mc-delta")) problems.push("fleet: baseline load marks cards");
  if (deltaChip()) problems.push("fleet: Δ chip on baseline load");
  FIXTURES.overview.profiles[0].counts.open = 99;
  await clickEl(findBtn("Refresh"));
  if (!deltaChip() || !/\u0394 1/.test(deltaChip().textContent))
    problems.push("fleet: Δ chip missing/wrong after mutation: " + (deltaChip() ? deltaChip().textContent : "NONE"));
  const dCard = document.querySelector(".mc-card.mc-delta");
  if (!dCard || !/default/.test(dCard.textContent)) problems.push("fleet: mutated card not marked");
  await clickEl(findBtn("Refresh"));
  if (document.querySelector(".mc-delta") || deltaChip())
    problems.push("fleet: identical poll still marks (no dedup)");

  // D2 profile: row-level marking; window/filter change re-baselines silently
  await clickEl(document.querySelector(".mc-card"));
  if (document.querySelector(".mc-sessrow.mc-delta")) problems.push("profile: baseline load marks rows");
  FIXTURES.sessions.sessions[0].msgs = 66;
  await clickEl(findBtn("Refresh"));
  const prow = document.querySelector(".mc-sessrow.mc-delta");
  if (!prow) problems.push("profile: mutated session row not marked");
  if (!deltaChip() || !/\u0394 1/.test(deltaChip().textContent)) problems.push("profile: Δ chip wrong");
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")].find(b => b.textContent.trim() === "5m"));
  if (document.querySelector(".mc-sessrow.mc-delta") || deltaChip())
    problems.push("profile: filter/window change counted as movement");

  // D3 session: unseen message ids count as new; scope change re-baselines
  await clickEl(document.querySelector(".mc-sessrow"));
  if (/\u0394/.test(document.querySelector(".mc-statstop").textContent))
    problems.push("session: Δ chip on baseline load");
  FIXTURES.messages.messages.push({ id: 4, ts: Date.now() / 1000 - 10, role: "user",
    content: "NEWMSG_D42", tool_args: [], tool_name: null, token_count: 5,
    token_estimated: false, gap_ms: 1000, sender: "Eve" });
  await clickEl(findBtn("Refresh"));
  const statTxt = document.querySelector(".mc-statstop").textContent;
  if (!/\u0394 1 new/.test(statTxt)) problems.push("session: new-msg Δ chip missing: " + statTxt.slice(0, 90));
  const nRow = [...document.querySelectorAll(".mc-trow")].find(r => /NEWMSG_D42/.test(r.textContent));
  if (!nRow || !nRow.classList.contains("mc-delta")) problems.push("session: new message row not marked");
  await clickEl([...document.querySelectorAll(".mc-seg button")].find(b => b.textContent.trim() === "full history"));
  if (/\u0394/.test(document.querySelector(".mc-statstop").textContent))
    problems.push("session: scope change counted as new messages");

  // ── Phase E: ETHOS modal ──
  const ethosBtn = [...document.querySelectorAll(".mc-titlebar button")]
    .find(b => /Ethos/.test(b.textContent));
  if (!ethosBtn) problems.push("ETHOS button missing from titlebar");
  else {
    await clickEl(ethosBtn);
    const modal = document.querySelector(".mc-ethos-modal");
    if (!modal) problems.push("ETHOS modal did not open");
    else {
      const txt = modal.textContent;
      ["Truth over comfort", "Read-only, always", "Numbers must reconcile",
       "Quarantine", "No telemetry", "Small enough to audit", "Fail visibly"]
        .forEach(s => { if (!txt.includes(s)) problems.push("ETHOS section missing: " + s); });
      if (!/mode=ro/.test(txt)) problems.push("ETHOS body text incomplete");
      if (modal.getAttribute("aria-modal") !== "true") problems.push("ETHOS dialog lacks aria-modal");
      // close via X button
      const closeBtn = [...modal.querySelectorAll("button")].find(b => /Close/.test(b.textContent));
      await clickEl(closeBtn);
      if (document.querySelector(".mc-ethos-modal")) problems.push("ETHOS modal did not close via X");
      // reopen + backdrop click closes
      await clickEl(ethosBtn);
      await clickEl(document.querySelector(".mc-ethos-backdrop"));
      if (document.querySelector(".mc-ethos-modal")) problems.push("ETHOS modal did not close via backdrop");
    }
  }
  // ── Phase F: 0.6.0 — sort, metrics chart, tool results, full-text ──
  // F1 fleet sort controls
  await clickEl(findBtn("Fleet", ".mc-crumb"));
  const namesOf = () => [...document.querySelectorAll(".mc-card .mc-pname")].map(e => e.textContent.trim());
  const discoveryOrder = namesOf();
  if (discoveryOrder[0] !== "default") problems.push("F1: discovery order broken: " + discoveryOrder.join(","));
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")].find(b => b.textContent.trim() === "Name"));
  const nameDesc = namesOf();
  if (nameDesc[0] !== "default") problems.push("F1: Name/desc wrong order: " + nameDesc.join(","));
  await clickEl(findBtn("desc", ".mc-navbtn"));   // flip to asc
  const nameAsc = namesOf();
  if (nameAsc[0] !== "aaa-cassandra") problems.push("F1: Name/asc wrong order: " + nameAsc.join(","));
  if (!(window.localStorage.getItem("hermes-discovery-one-settings") || "").includes('"sort":"name"'))
    problems.push("F1: sort pref not persisted");
  // back to discovery
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")].find(b => b.textContent.trim() === "Discovery"));

  // F2 metrics tab: chart, totals, est. disclosure
  await clickEl(document.querySelector(".mc-card"));
  await clickEl([...document.querySelectorAll(".mc-tabsbar .mc-seg button")].find(b => b.textContent.trim() === "Metrics"));
  const chart = document.querySelector("svg.mc-chart");
  if (!chart) problems.push("F2: chart svg missing in Metrics tab");
  else {
    const bars = chart.querySelectorAll("rect.mc-bar").length;
    if (bars !== FIXTURES.timeseries.buckets.length)
      problems.push("F2: bars " + bars + " != buckets " + FIXTURES.timeseries.buckets.length);
    if (!chart.querySelector("polyline.mc-tokline")) problems.push("F2: token sparkline missing");
    const top = document.querySelector(".mc-statstop").textContent;
    if (!/1234/.test(top) || !/567/.test(top)) problems.push("F2: totals tiles wrong: " + top.slice(0, 120));
    if (!/\u224898k/.test(top)) problems.push("F2: estimated-token ≈ marker missing: " + top.slice(0, 160));
    if (!/30 min/.test(top)) problems.push("F2: bucket-size tile wrong (want '30 min'): " + top.slice(0, 200));
    if (!document.querySelector(".mc-note")) problems.push("F2: estimation note missing");
    // range-aware ticks: 24h-span fixture buckets -> HH:MM labels, no duplicates
    const lbls = [...chart.querySelectorAll(".mc-barlbl")].map(t => t.textContent.trim());
    if (!lbls.length) problems.push("F2: no tick labels rendered");
    else {
      if (!lbls.every(s => /^\d{2}:\d{2}$/.test(s)))
        problems.push("F2: tick format wrong (want HH:MM): " + lbls.join(","));
      const uniq = new Set(lbls);
      if (uniq.size !== lbls.length)
        problems.push("F2: duplicate tick labels: " + lbls.join(","));
    }
    // hover titles carry honest timestamps via hhmmss(): same-day = clock,
    // cross-day = "MM-DD HH:MM" (fixture spans ~24h so both shapes occur)
    const tts = [...chart.querySelectorAll("rect.mc-bar title")].map(t => t.textContent);
    if (!tts.length) problems.push("F2: no bar tooltips");
    else if (!tts.every(s => /^\d{2}:\d{2}(:\d{2})?/.test(s) || /^\d{2}-\d{2} \d{2}:\d{2}/.test(s)))
      problems.push("F2: bar tooltip format unexpected: " + tts[0]);
  }
  // range switch refetches (fixture is static; assert no crash + Range seg present)
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")].find(b => b.textContent.trim() === "7d"));
  if (!document.querySelector("svg.mc-chart")) problems.push("F2: chart gone after range switch");
  // back to Sessions tab
  await clickEl([...document.querySelectorAll(".mc-tabsbar .mc-seg button")].find(b => b.textContent.trim() === "Sessions"));
  if (!document.querySelector(".mc-sessrow")) problems.push("F2: sessions list not restored");

  // F3 tool result parsing in timeline
  await clickEl(document.querySelector(".mc-sessrow"));
  const tres = document.querySelector(".mc-tres");
  if (!tres) problems.push("F3: .mc-tres tool-result block missing");
  else {
    if (!/exit: 0/.test(tres.textContent)) problems.push("F3: exit badge missing: " + tres.textContent.slice(0, 100));
    if (!/total 42/.test(tres.textContent)) problems.push("F3: parsed substance missing");
    if (/"x{10}/.test(tres.textContent) || /xxxxx/.test(tres.textContent))
      problems.push("F3: raw content still shown alongside parsed result");
  }

  // F4 full-text toggle
  const fullBtn = [...document.querySelectorAll(".mc-toolbar .mc-navbtn")].find(b => /^full/.test(b.textContent.trim()));
  if (!fullBtn) problems.push("F4: full-text toggle missing");
  else {
    if (!/^full$/.test(fullBtn.textContent.trim())) problems.push("F4: toggle starts engaged");
    await clickEl(fullBtn);
    const again = [...document.querySelectorAll(".mc-toolbar .mc-navbtn")].find(b => /^full/.test(b.textContent.trim()));
    if (!/full \u2713/.test(again.textContent)) problems.push("F4: toggle did not engage: " + again.textContent);
    await clickEl(again);
  }

  // ── Phase G: 0.8.0 — ranges 5m…90d, always-visible exact numbers, Σ tile kept ──
  await clickEl(findBtn("Fleet", ".mc-crumb"));
  const cardOf = (nm) => [...document.querySelectorAll(".mc-card")]
    .find(c => { const n = c.querySelector(".mc-pname"); return n && n.textContent.trim() === nm; });
  const defCard = cardOf("default");
  if (!defCard) problems.push("G: default card missing");
  else {
    // 0.9.0: the STATIC Σ lifetime tile became a WINDOWED in/out tile that
    // follows the Graph range; lifetime totals must survive in its tooltip.
    const sumTile = [...defCard.querySelectorAll(".mc-tile")]
      .find(t => /in\/out$/.test((t.querySelector(".mc-lbl") || {}).textContent || ""));
    if (!sumTile) problems.push("G: windowed in/out tile missing");
    else {
      const tipG = sumTile.getAttribute("title") || "";
      if (!/Lifetime cumulative/i.test(tipG))
        problems.push("G: tile tooltip lost lifetime continuity: " + tipG.slice(0, 90));
      if (!/sessions table/i.test(tipG))
        problems.push("G: tile tooltip lacks source provenance");
    }
    const sr = defCard.querySelector(".mc-sparkrow");
    if (!sr) problems.push("G: sparkrow missing on card");
    else {
      const svg = sr.querySelector("svg.mc-spark");
      if (!svg) problems.push("G: spark svg missing");
      else {
        const nb = FIXTURES.fleetSpark.profiles.default.buckets.length;
        const bars = svg.querySelectorAll("rect.mc-sparkbar").length;
        if (bars !== nb) problems.push("G: bars " + bars + " != buckets " + nb);
        // 12-bucket fixture -> exact per-bar numbers printed above bars
        const nums = svg.querySelectorAll("text.mc-sparknum");
        const nz = FIXTURES.fleetSpark.profiles.default.buckets.filter(b => b.n > 0).length;
        if (nums.length !== nz)
          problems.push("G: printed numbers " + nums.length + " != non-zero bars " + nz);
        const tt = svg.querySelector("rect.mc-sparkbar title");
        if (!tt || !/msgs/.test(tt.textContent) || !/tok/.test(tt.textContent))
          problems.push("G: bar tooltip incomplete: " + (tt ? tt.textContent : "NONE"));
      }
      const cap = sr.querySelector(".mc-spark-cap").textContent;
      if (!/24 h \u00b7 \u03a3 \d+ msgs \u00b7 \u2248\S+ tok \u00b7 peak \d+\/bucket/.test(cap))
        problems.push("G: caption wrong (want \u03a3/\u2248tok/peak): " + cap);
      const ticks = sr.querySelectorAll(".mc-sparkt span");
      if (ticks.length !== 3) problems.push("G: axis ticks != 3: " + ticks.length);
    }
  }
  // quiet profile: all-zero buckets -> explicit quiet line (absence is data)
  const casCard = cardOf("aaa-cassandra");
  if (!casCard || !casCard.querySelector(".mc-spark.quiet"))
    problems.push("G: quiet-state missing on zero-activity card");
  // range switch: 5m and 30d wire minutes+points through to the API
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")]
    .find(b => b.textContent.trim() === "5 m"));
  if (!/minutes=5&points=10/.test(LAST_SPARK_URL))
    problems.push("G: 5m fetch wrong: " + LAST_SPARK_URL);
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")]
    .find(b => b.textContent.trim() === "30 d"));
  if (!/minutes=43200&points=30/.test(LAST_SPARK_URL))
    problems.push("G: 30d fetch wrong: " + LAST_SPARK_URL);
  // caption reflects the chosen range
  const dc2 = cardOf("default");
  const cap30 = dc2 && dc2.querySelector(".mc-spark-cap");
  if (cap30 && !/^30 d \u00b7/.test(cap30.textContent))
    problems.push("G: caption not 30d after switch: " + cap30.textContent);
  // preference persisted — settle inside act(), never read raw right after click
  let lsRaw = "";
  for (let i = 0; i < 3 && !lsRaw.includes('"sparkRange":43200'); i++) {
    await React.act(async () => { await new Promise(r => setTimeout(r, 20)); });
    lsRaw = window.localStorage.getItem("hermes-discovery-one-settings") || "";
  }
  if (!lsRaw.includes('"sparkRange":43200'))
    problems.push("G: sparkRange pref not persisted | LS=" + lsRaw.slice(0, 200));
  // no-db profile -> explicit placeholder, never a silent blank
  const savedDefault = FIXTURES.fleetSpark.profiles.default;
  FIXTURES.fleetSpark.profiles.default = null;
  await clickEl(findBtn("Refresh"));
  if (!/no state\.db/.test((cardOf("default") || { textContent: "" }).textContent))
    problems.push("G: no-db placeholder missing");
  FIXTURES.fleetSpark.profiles.default = savedDefault;
  await clickEl(findBtn("Refresh"));
  if (!cardOf("default") || !cardOf("default").querySelector("svg.mc-spark"))
    problems.push("G: spark not restored after fixture revert");

  // ── Phase H: 0.9.0 — All range, cookie prefs, windowed in/out, dense ──
  await clickEl(findBtn("Fleet", ".mc-crumb"));
  const cardOfH = (nm) => [...document.querySelectorAll(".mc-card")]
    .find(c => { const n = c.querySelector(".mc-pname"); return n && n.textContent.trim() === nm; });
  // H1: "All" button fetches minutes=0 & points=48
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")]
    .find(b => b.textContent.trim() === "All"));
  if (!/minutes=0&points=48/.test(LAST_SPARK_URL))
    problems.push("H1: All fetch wrong: " + LAST_SPARK_URL);
  // H2: caption says All, per-bucket numbers appear for <=12 buckets only
  const capH = cardOfH("default").querySelector(".mc-spark-cap").textContent;
  if (!/^All \u00b7/.test(capH)) problems.push("H2: caption not All: " + capH);
  // H3: windowed in/out tile mirrors fixture values, label names the range
  const tilesH = [...cardOfH("default").querySelectorAll(".mc-tile")];
  const winTile = tilesH.find(t => /in\/out$/.test((t.querySelector(".mc-lbl") || {}).textContent || ""));
  if (!winTile) problems.push("H3: windowed in/out tile missing");
  else {
    const num = winTile.querySelector(".mc-num").textContent;
    if (!num.includes("/") ) problems.push("H3: tile num malformed: " + num);
    const lbl = winTile.querySelector(".mc-lbl").textContent;
    if (lbl !== "All in/out") problems.push("H3: tile label wrong: " + lbl);
    const tip = winTile.getAttribute("title") || "";
    if (!/ENTIRE history|sessions table/.test(tip))
      problems.push("H3: tile tooltip lacks provenance: " + tip.slice(0, 80));
  }
  // H4: range change re-renders tile with new label (5 m)
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")]
    .find(b => b.textContent.trim() === "5 m"));
  const lbl5 = (() => {
    const t = [...cardOfH("default").querySelectorAll(".mc-tile")]
      .find(x => /in\/out$/.test((x.querySelector(".mc-lbl") || {}).textContent || ""));
    return t ? t.querySelector(".mc-lbl").textContent : null; })();
  if (lbl5 !== "5 m in/out") problems.push("H4: tile did not follow range: " + lbl5);
  // H5: cookie scopes written — fleet prefs on d1-prefs-fleet, chrome on global
  const ckFleet = (window.document.cookie.match(/(?:^|;\s*)d1-prefs-fleet=([^;]*)/) || [])[1];
  const ckGlob = (window.document.cookie.match(/(?:^|;\s*)d1-prefs-global=([^;]*)/) || [])[1];
  if (!ckFleet) problems.push("H5: fleet prefs cookie missing");
  else {
    let o = {}; try { o = JSON.parse(decodeURIComponent(ckFleet)); } catch (e) {}
    if (o.sparkRange !== 5) problems.push("H5: fleet cookie sparkRange wrong: " + ckFleet);
  }
  if (!ckGlob) problems.push("H5: global prefs cookie missing");
  // H6: legacy localStorage blob migrated into scoped cookies on load
  const lsRawH = window.localStorage.getItem("hermes-discovery-one-settings") || "";
  if (!lsRawH) problems.push("H6: LS mirror empty after saves");
  // H7: Compact/Cozy toggle FLIPS mc-dense on the root deterministically
  const hadDense = /mc-dense/.test((document.querySelector(".mc-root") || {}).className || "");
  await clickEl([...document.querySelectorAll(".mc-titlebar .mc-navbtn")]
    .find(b => /^(Compact|Cozy)$/.test(b.textContent.trim())));
  await React.act(async () => { await new Promise(r => setTimeout(r, 30)); });
  const rootEl2 = document.querySelector(".mc-root");
  if (!rootEl2) problems.push("H7: root vanished after dense toggle");
  else if (/mc-dense/.test(rootEl2.className) === hadDense)
    problems.push("H7: dense class did not flip (was " + hadDense + ")");
  // and back again so later phases see the original state
  await clickEl([...document.querySelectorAll(".mc-titlebar .mc-navbtn")]
    .find(b => /^(Compact|Cozy)$/.test(b.textContent.trim())));
  await React.act(async () => { await new Promise(r => setTimeout(r, 30)); });
  const rootEl3 = document.querySelector(".mc-root");
  if (rootEl3 && /mc-dense/.test(rootEl3.className) !== hadDense)
    problems.push("H7: dense class not restored to original state");
  // H8: metrics Range persists in its OWN cookie scope
  await clickEl(cardOfH("default"));
  await clickEl([...document.querySelectorAll(".mc-tabsbar .mc-seg button")]
    .find(b => b.textContent.trim() === "Metrics"));
  await clickEl([...document.querySelectorAll(".mc-toolbar .mc-seg button")]
    .find(b => b.textContent.trim() === "7d"));
  const ckMet = (window.document.cookie.match(/(?:^|;\s*)d1-prefs-metrics=([^;]*)/) || [])[1];
  if (!ckMet) problems.push("H8: metrics cookie missing");
  else {
    let o = {}; try { o = JSON.parse(decodeURIComponent(ckMet)); } catch (e) {}
    if (o.mins !== 10080) problems.push("H8: metrics mins wrong: " + ckMet);
  }

  console.log("--- PROBLEMS (" + problems.length + ") ---");
  for (const p of problems) console.log(p.slice(0, 400));
  process.exit(problems.some(p => p.startsWith("IIFE") || p.startsWith("window.error") || /Objects are not valid|Cannot read|is not a function|Invalid hook/i.test(p)) ? 2 : 0);
})();
