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
                 { src: "tui", n: 9 }, { src: "kanban", n: 9 }, { src: "wat?", n: 2 } ] } ] },
  sessions: { profile: "default", window_min: 1440, user_filter: "", sessions: [
    { id: "s1", title: "Casual greeting check-in", peer: "jtoberling", src: "matrix",
      model: "qwen", last: Date.now()/1000 - 60, msgs: 65, tools: 32, in_tok: 1000, out_tok: 200,
      state: "active", state_note: null },
    { id: "s2", title: "Second session", peer: null, src: "local",
      model: null, last: Date.now()/1000 - 3600, msgs: 4, tools: 1, in_tok: 10, out_tok: 2,
      state: "ended", state_note: "user_reset" }]},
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
      { id: 3, ts: Date.now()/1000 - 298, role: "tool", content: "x".repeat(500), tool_args: [], tool_name: "terminal", token_count: 512, token_estimated: true, gap_ms: 6850000 }],
    counters: { shown: 3, meta_hidden: 1 }}};

function fetchJSON(url) {
  if (url.includes("/overview")) return Promise.resolve(FIXTURES.overview);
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
  console.log("--- PROBLEMS (" + problems.length + ") ---");
  for (const p of problems) console.log(p.slice(0, 400));
  process.exit(problems.some(p => p.startsWith("IIFE") || p.startsWith("window.error") || /Objects are not valid|Cannot read|is not a function|Invalid hook/i.test(p)) ? 2 : 0);
})();
