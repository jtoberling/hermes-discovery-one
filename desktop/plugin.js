/**
 * hermes-discovery-one — Desktop Plugin SDK (v0.13.0, self-contained port, base-path aware)
 *
 * A MissionControl UI (korábbi dashboard/dist/index.js, 924 sor) változatlan
 *测试telenül fut tovább: az IIFE helyett ESM module, a SDK-hozzáférés
 * lokális shim (React/hooks/fetchJSON/timeAgo), a style.css beágyazva
 * <style> elemtként — nincs DOM-injektálás, nincs külső fájlfüggőség,
 * egy önálló plugin.js fájl.
 *
 * Backend: ugyanaz a FastAPI router (/api/plugins/hermes-discovery-one/*),
 * fetch-en keresztül, same-origin cookie-val. Read-only.
 */
import { ROUTES_AREA, SIDEBAR_NAV_AREA, STATUSBAR_AREAS, host } from '@hermes/plugin-sdk'
import * as React from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'hermes-discovery-one'

const D1_CSS = "/* All typography in em \u2014 scales proportionally with .mc-root font-size (S/M/L). */\n.mc-root{--mc-gap:14px}\n.mc-titlebar{display:flex;align-items:baseline;gap:12px;margin-bottom:6px}\n.mc-title{font-size:1.3em;font-weight:650}\n.mc-sub{font-size:.86em;color:var(--color-muted-foreground,var(--color-muted,#888))}\n.mc-crumbs{display:flex;align-items:center;gap:6px;margin:8px 0 14px;flex-wrap:wrap}\n.mc-crumb{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:9px;border:1px solid var(--color-border);background:color-mix(in srgb,var(--color-card) 55%,transparent);cursor:pointer;font-size:.95em;font-weight:600;line-height:1.2;transition:filter .12s}\n.mc-crumb:hover{filter:brightness(1.18)}\n.mc-crumb.cur{cursor:default}\n.mc-crumb.lvl0{color:#0ea5e9;border-color:color-mix(in srgb,#0ea5e9 42%,transparent);background:color-mix(in srgb,#0ea5e9 11%,transparent)}\n.mc-crumb.lvl1{color:#8b5cf6;border-color:color-mix(in srgb,#8b5cf6 42%,transparent);background:color-mix(in srgb,#8b5cf6 11%,transparent)}\n.mc-crumb.lvl2{color:#10b981;border-color:color-mix(in srgb,#10b981 42%,transparent);background:color-mix(in srgb,#10b981 11%,transparent)}\n.mc-crumb.lvl3{color:#d97706;border-color:color-mix(in srgb,#d97706 45%,transparent);background:color-mix(in srgb,#d97706 11%,transparent)}\n.mc-crumb.cur.lvl0{background:color-mix(in srgb,#0ea5e9 24%,transparent)}\n.mc-crumb.cur.lvl1{background:color-mix(in srgb,#8b5cf6 24%,transparent)}\n.mc-crumb.cur.lvl2{background:color-mix(in srgb,#10b981 24%,transparent)}\n.mc-crumb.cur.lvl3{background:color-mix(in srgb,#d97706 24%,transparent)}\n.mc-sep{opacity:.5}\n.mc-toolbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}\n.mc-seg{display:inline-flex;border:1px solid var(--color-border);border-radius:var(--radius,10px);overflow:hidden}\n.mc-seg button{padding:6px 14px;font-size:.9em;background:none;border:none;cursor:pointer;color:inherit;opacity:.65;min-height:30px}\n.mc-seg button.on{background:color-mix(in srgb,var(--color-primary) 15%,transparent);opacity:1}\n.mc-toggle-lbl{font-size:.9em;opacity:.7}\n.mc-auto-lbl{font-size:.9em;opacity:.7;margin-left:4px}\n.mc-search{border:1px solid var(--color-border);border-radius:var(--radius,10px);padding:6px 12px;font-size:.95em;\n  background:var(--color-background);width:220px;min-height:30px}\n.mc-navbtn{border:1px solid var(--color-border);border-radius:var(--radius,10px);padding:6px 13px;font-size:.9em;\n  background:none;cursor:pointer;color:inherit;min-height:30px}\n.mc-navbtn:disabled{opacity:.35;cursor:default}\n.mc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:var(--mc-gap)}\n.mc-card{background:var(--color-card);border:1px solid color-mix(in srgb,var(--color-muted-foreground,#9aa4b2) 34%,var(--color-border));box-shadow:0 1px 3px rgba(0,0,0,.22);border-radius:var(--radius,10px);\n  padding:13px 15px;cursor:pointer;transition:border-color .12s}\n.mc-card:hover{border-color:var(--color-ring)}\n.mc-row{display:flex;align-items:center;gap:8px}\n.mc-pname{font-weight:650;font-size:1.07em}\n.mc-dot{width:8px;height:8px;border-radius:50%;margin-left:auto;background:#666}\n.mc-dot.ok{background:var(--color-success,#4ade80);box-shadow:0 0 7px var(--color-success,#4ade80)}\n.mc-dot.off{background:var(--color-destructive,#ff6b6b);box-shadow:0 0 7px var(--color-destructive,#ff6b6b)}\n.mc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}\n.mc-chip{font-size:.79em;border:1px solid var(--color-border);border-radius:99px;padding:0 9px;opacity:.8}\n.mc-chip.ok{color:var(--color-success,#4ade80)}\n.mc-chip.err{color:var(--color-destructive,#ff6b6b)}\n.mc-chip.attn{color:var(--color-warning,#ffd479);border-color:color-mix(in srgb,var(--color-warning,#ffd479) 55%,transparent)}\n.mc-chip.stale{opacity:.35;font-style:italic}\n.mc-status{margin-left:auto;font-size:.72em;font-weight:700;letter-spacing:.05em;text-transform:uppercase;\n  padding:2px 9px;border-radius:99px;border:1px solid var(--color-border);opacity:.85;white-space:nowrap}\n.mc-status.running{color:var(--color-success,#4ade80);border-color:color-mix(in srgb,var(--color-success,#4ade80) 50%,transparent)}\n.mc-status.stopped{opacity:.45}\n.mc-status.stale{color:var(--color-warning,#ffd479)}\n.mc-status.parked{opacity:.5;font-style:italic}\n.mc-status.unknown{opacity:.35}\n.mc-tiles{display:flex;gap:16px;margin-top:10px;flex-wrap:wrap}\n.mc-num{font-size:1.07em;font-weight:650;font-family:var(--font-mono,monospace)}\n.mc-lbl{font-size:.72em;opacity:.6;text-transform:uppercase;letter-spacing:.06em}\n.mc-meta{font-size:.86em;opacity:.65}\n.mc-sessrow{display:grid;grid-template-columns:1fr auto;gap:6px 18px;background:var(--color-card);\n  border:1px solid var(--color-border);border-radius:var(--radius,10px);padding:10px 15px;margin-bottom:8px;cursor:pointer}\n.mc-sessrow:hover{border-color:var(--color-ring)}\n.mc-stitle{font-weight:550}\n.mc-sright{display:flex;align-items:center;gap:10px;justify-content:flex-end}\n.mc-snums{font-family:var(--font-mono,monospace);font-size:.86em;opacity:.7;white-space:nowrap;text-align:right}\n.mc-state{font-size:.72em;font-weight:700;letter-spacing:.04em;text-transform:uppercase;\n  padding:1px 8px;border-radius:99px;border:1px solid var(--color-border);opacity:.85;white-space:nowrap}\n.mc-state.active{color:var(--color-success,#4ade80);border-color:color-mix(in srgb,var(--color-success,#4ade80) 50%,transparent)}\n.mc-state.idle{color:var(--color-warning,#ffd479)}\n.mc-state.open{opacity:.5}\n.mc-state.ended{opacity:.4}\n.mc-state.handoff{color:var(--color-primary)}\n.mc-state.unknown{opacity:.35}\n.mc-timeline{border:1px solid var(--color-border);border-radius:var(--radius,10px);\n  background:var(--color-card);overflow:hidden}\n.mc-trow{display:grid;grid-template-columns:auto 90px 1fr;gap:10px;padding:6px 13px;\n  border-bottom:1px solid color-mix(in srgb,var(--color-border) 45%,transparent);align-items:start}\n.mc-trow:last-child{border-bottom:none}\n.mc-tt{font-family:var(--font-mono,monospace);font-size:.79em;opacity:.5;padding-top:2px;white-space:nowrap}\n.mc-role{font-size:.75em;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding-top:3px;\n  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.mc-role.user{color:var(--mc-user,var(--color-warning,#ffd479))}\n.mc-role.assistant{color:var(--color-primary)}\n.mc-role.tool{opacity:.65}\n.mc-role.system{color:var(--color-warning,#ffb454)}\n.mc-body{font-size:.93em;white-space:pre-wrap;word-break:break-word}\n.mc-body.pre{font-family:var(--font-mono,monospace);font-size:.86em;line-height:1.45}\n.mc-body.clamped{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer}\n.mc-toolchip{display:inline-block;font-size:.79em;font-family:var(--font-mono,monospace);color:var(--color-primary);\n  border:1px dashed color-mix(in srgb,var(--color-primary) 45%,transparent);border-radius:6px;padding:0 7px;margin:2px 6px 2px 0;cursor:pointer}\n.mc-argrow{margin:2px 0}\n.mc-args{margin:4px 0 2px;padding:8px 10px;border:1px solid var(--color-border);border-radius:6px;\n  background:color-mix(in srgb,var(--color-background) 60%,transparent);\n  font-family:var(--font-mono,monospace);font-size:.82em;line-height:1.4;white-space:pre-wrap;word-break:break-word;max-height:340px;overflow:auto}\n.mc-metrics{float:right;font-family:var(--font-mono,monospace);font-size:.75em;opacity:.5;margin-left:8px}\n.mc-metric-est{opacity:.6;font-style:italic}\n.mc-live{margin-left:auto;display:flex;align-items:center;gap:10px}\n.mc-countdown{font-family:var(--font-mono,monospace);font-size:.86em;opacity:.6}\n.mc-pill{padding:5px 12px;border-radius:12px;border:1px solid var(--color-border);background:transparent;\n  color:inherit;opacity:.55;cursor:pointer;font-size:.9em;text-transform:capitalize;min-height:28px}\n.mc-pill.on{opacity:1;border-color:var(--color-ring);background:color-mix(in srgb,var(--color-accent) 10%,transparent)}\n/* \u2500\u2500 0.9.0: Cozy/Compact is a REAL density switch \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n   Compact tightens every vertical rhythm lever at once \u2014 grid gap, card\n   padding, tile sizing, row heights, chip size, titlebar spacing \u2014 so the\n   difference is visible at a glance, not four paddings nobody notices.\n   Tap targets stay >=30px per ETHOS \u00a7accessibility: buttons keep their\n   min-height; only non-interactive spacing shrinks. */\n.mc-root.mc-dense{--mc-gap:7px}\n.mc-dense .mc-titlebar{margin-bottom:3px;gap:8px}\n.mc-dense .mc-toolbar{margin-bottom:7px;gap:8px}\n.mc-dense .mc-card{padding:5px 8px;border-radius:7px}\n.mc-dense .mc-row{gap:6px}\n.mc-dense .mc-pname{font-size:.98em}\n.mc-dense .mc-status{font-size:.82em}\n.mc-dense .mc-tiles{gap:8px;margin-top:5px}\n.mc-dense .mc-tile{padding:3px 6px;min-width:5em}\n.mc-dense .mc-num{font-size:.98em}\n.mc-dense .mc-lbl{font-size:.66em;letter-spacing:.03em}\n.mc-dense .mc-chips{gap:4px;margin-top:5px}\n.mc-dense .mc-chip{font-size:.7em;padding:0 6px;opacity:.68}\n.mc-dense .mc-sessrow{padding:4px 9px;gap:4px 12px}\n.mc-dense .mc-trow{padding:2px 9px;gap:7px}\n.mc-dense .mc-tabsbar{margin-bottom:6px}\n.mc-dense svg.mc-spark{height:26px}\n.mc-dense .mc-sparkrow{margin:5px 0 6px;padding-top:5px}\n.mc-dense .mc-spark-cap{font-size:.7em;margin-bottom:2px}\n.mc-dense .mc-sparkt{font-size:.6em;margin-top:1px}\n.mc-dense .mc-statstop{gap:8px;margin-bottom:6px}\n.mc-dense .mc-note{font-size:.78em;margin:4px 0}\n.mc-dense .mc-crumbs{margin-bottom:6px}\n.mc-dense .mc-crumb{padding:4px 10px;font-size:.88em}\n/* interactive elements keep their touch geometry */\n.mc-dense .mc-seg button,.mc-dense .mc-navbtn{min-height:30px}\n/* session stats bar \u2014 above the timeline, readable */\n.mc-statstop{display:flex;flex-wrap:wrap;align-items:center;margin-bottom:10px;padding:9px 14px;\n  border:1px solid var(--color-border,#2a2f3a);border-radius:10px;background:var(--color-card,#161a22);\n  font-size:.95em;color:var(--color-text,#dfe3ec)}\n/* per-message sender tag */\n.mc-sender{display:inline-block;margin:0 0 3px;padding:1px 8px;border-radius:99px;\n  border:1px solid rgba(167,139,250,.45);background:rgba(167,139,250,.10);\n  color:#a78bfa;font-size:.72em;font-weight:700}\n/* \u2500\u2500 0.6.0: metrics chart, tool results, tabs, sort bar \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */\n.mc-tabsbar{margin-bottom:10px}\n.mc-chart{width:100%;height:auto;max-height:220px;background:var(--color-card,#161a22);\n  border:1px solid var(--color-border,#2a2f3a);border-radius:10px;display:block}\n/* \u2500\u2500 0.7.0: fleet-card activity sparklines \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */\n.mc-sparkrow{margin:8px 0 10px;padding-top:8px;border-top:1px dashed var(--color-border,#2a2f3a)}\n.mc-spark-cap{font-size:.74em;opacity:.62;margin-bottom:4px;letter-spacing:.02em}\nsvg.mc-spark{width:100%;height:40px;display:block;border-radius:4px;overflow:visible}\n.mc-sparkbar{fill:color-mix(in srgb,var(--mc-blue) 78%,transparent)}\n.mc-sparknum{font-size:7px;fill:var(--color-muted-foreground,#9aa4b5);opacity:.95}\n.mc-sparkt{display:flex;justify-content:space-between;gap:6px;margin-top:2px;\n  font-size:.66em;opacity:.55;font-family:var(--font-mono,monospace);white-space:nowrap}\n.mc-spark.quiet,.mc-spark-empty{font-size:.78em;opacity:.5;font-style:italic;padding:2px 0}\n/* \u2500\u2500 0.6.2: data-viz palette \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n   The host theme maps --color-primary to CREAM (#ffe6cb \u2014 it is the text\n   color, not an accent) and --color-warning to GOLD (#ffbd38). Borrowing\n   those tokens painted every bar gold. Plugin-scoped fixed palette,\n   chosen for the dark-teal host background; host semantic tokens are used\n   only where their meaning is real (--color-success green, destructive). */\n.mc-root{\n  --mc-blue:#7fb1ee;     /* messages, interactive accents */\n  --mc-terra:#e2825a;    /* tool-call overlay in charts */\n  --mc-user:#e8c07d;     /* user role labels \u2014 soft, not screaming */\n}\n.mc-bar{fill:color-mix(in srgb,var(--mc-blue) 80%,transparent)}\n.mc-bar-tool{fill:color-mix(in srgb,var(--mc-terra) 85%,transparent)}\n.mc-tokline{stroke:var(--color-success,#4ade80);stroke-width:1.5;opacity:.85}\n.mc-barlbl{fill:var(--color-muted-foreground,#888);font-size:9px}\n.mc-note{font-size:.8em;opacity:.65;margin:4px 0 8px}\n.mc-tres{margin-top:2px}\n.mc-trbs{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:4px}\n.mc-trb{font-size:.72em;padding:1px 8px;border-radius:99px;border:1px solid var(--color-border,#2a2f3a);opacity:.85}\n.mc-trb.ok{color:var(--color-success,#4ade80);border-color:color-mix(in srgb,var(--color-success,#4ade80) 45%,transparent)}\n.mc-trb.err{color:var(--color-destructive,#ff6b6b);border-color:color-mix(in srgb,var(--color-destructive,#ff6b6b) 45%,transparent)}\n.mc-trmore{margin-top:5px;font-size:.78em}\n@media (max-width:480px){\n  .mc-toolbar{gap:6px}\n  .mc-tabsbar .mc-seg button{padding:6px 10px}\n}\n/* \u2500\u2500 ETHOS modal \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */\n.mc-ethos-btn{white-space:nowrap}\n.mc-ethos-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;\n  display:flex;align-items:center;justify-content:center;padding:4vh 3vw}\n.mc-ethos-modal{background:var(--color-card,#161a22);border:1px solid var(--color-border,#2a2f3a);\n  border-radius:14px;max-width:720px;width:100%;max-height:92vh;display:flex;flex-direction:column;\n  box-shadow:0 18px 60px rgba(0,0,0,.5)}\n.mc-ethos-head{display:flex;align-items:center;justify-content:space-between;gap:10px;\n  padding:14px 18px;border-bottom:1px solid var(--color-border,#2a2f3a)}\n.mc-ethos-title{font-weight:700;letter-spacing:.14em;font-size:1.05em}\n.mc-ethos-body{padding:16px 20px;overflow-y:auto;font-size:.95em;line-height:1.55}\n.mc-ethos-lede{opacity:.8;margin:0 0 14px;font-style:italic}\n.mc-ethos-sec{margin-bottom:13px}\n.mc-ethos-st{font-weight:650;color:var(--color-primary,var(--color-accent,#7aa2f7));margin-bottom:2px}\n.mc-ethos-sb{opacity:.82;white-space:pre-line}\n.mc-ethos-foot{opacity:.55;font-size:.85em;margin-top:14px;border-top:1px solid var(--color-border,#2a2f3a);padding-top:10px}\n@media (max-width:480px){\n  .mc-ethos-modal{max-height:96vh;border-radius:10px}\n  .mc-ethos-body{padding:12px 14px}\n}\n.mc-chans{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}\n.mc-chan{font-size:.68em;font-weight:700;letter-spacing:.05em;text-transform:lowercase;\n  padding:0 7px;border-radius:99px;border:1px solid currentColor;opacity:.85;white-space:nowrap;cursor:default}\n.mc-chan.ch-matrix{color:#4ade80}.mc-chan.ch-telegram{color:#38bdf8}.mc-chan.ch-signal{color:#60a5fa}\n.mc-chan.ch-discord{color:#a78bfa}.mc-chan.ch-slack{color:#e879f9}.mc-chan.ch-whatsapp{color:#4ade80}\n.mc-chan.ch-kanban{color:#facc15}.mc-chan.ch-cron{color:#fb923c}.mc-chan.ch-subagent{color:#34d399}\n.mc-chan.ch-oneshot{color:#f87171}.mc-chan.ch-tui{color:#a78bfa}.mc-chan.ch-cli{color:#f472b6}\n.mc-chan.ch-webhook{color:#22d3ee}.mc-chan.ch-local{color:#9ca3af}.mc-chan.ch-other{color:#9ca3af}\n.mc-empty{padding:36px;text-align:center;opacity:.6;border:1px dashed var(--color-border);border-radius:var(--radius,10px)}\n.mc-footer{margin-top:12px;font-size:.86em;opacity:.6}\n/* \u2500\u2500 changed-since-last-poll highlight \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */\n.mc-delta{position:relative}\n.mc-delta::before{content:\"\";position:absolute;left:0;top:0;bottom:0;width:3px;\n  border-radius:3px;background:var(--color-warning,#ffd479);opacity:.85}\n.mc-card.mc-delta{border-color:color-mix(in srgb,var(--color-warning,#ffd479) 45%,transparent)}\n.mc-trow.mc-delta{background:color-mix(in srgb,var(--color-warning,#ffd479) 6%,transparent)}\n/* \u2500\u2500 narrow viewports (phone-first, \u2264480px) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */\n@media (max-width:480px){\n  .mc-root{--mc-gap:10px}\n  .mc-grid{grid-template-columns:1fr}\n  .mc-titlebar{flex-wrap:wrap;gap:6px}\n  .mc-live{margin-left:0;width:100%;flex-wrap:wrap;gap:6px}\n  .mc-toolbar{gap:8px}\n  .mc-search{width:100%;order:9}\n  .mc-seg button{padding:6px 10px;font-size:.85em}\n  .mc-navbtn{padding:6px 10px}\n  .mc-card{padding:10px 12px}\n  .mc-row{flex-wrap:wrap}\n  .mc-status{margin-left:0}\n  .mc-tiles{gap:10px}\n  .mc-tile{min-width:7em}\n  .mc-trow{grid-template-columns:auto 1fr;grid-template-areas:\"tt role\" \"body body\";row-gap:2px}\n  .mc-tt{grid-area:tt}.mc-role{grid-area:role}\n  .mc-trow>div:nth-child(3){grid-area:body}\n  .mc-sessrow{grid-template-columns:1fr}\n  .mc-sright{justify-content:flex-start;flex-wrap:wrap}\n  .mc-statstop{font-size:.9em;padding:8px 10px}\n  .mc-crumbs{gap:4px}\n}\n\n.mc-crumb:focus-visible{outline:2px solid var(--color-ring,var(--color-primary,#0ea5e9));outline-offset:2px}\n.mc-navbtn:focus-visible,.mc-seg button:focus-visible{outline:2px solid var(--color-ring,var(--color-primary,#0ea5e9));outline-offset:1px}\n"

function d1TimeAgo(ts) {
  if (!ts) return '\u2014'
  // FLOOR THE DIFFERENCE, not the left operand: the backend returns REAL
  // epoch floats (SQLite), so floor(now) - floatTs keeps the fraction.
  const s = Math.max(0, Math.floor(Date.now() / 1000 - Number(ts)))
  if (s < 60) return s + 's'
  if (s < 3600) return Math.floor(s / 60) + 'm'
  if (s < 86400) return Math.floor(s / 3600) + 'h'
  return Math.floor(s / 86400) + 'd'
}

// Authenticated data door: the SDK context handed to register() exposes
// ctx.rest - a profile-aware, namespace-scoped JSON client for this plugin's
// own backend (/api/plugins/hermes-discovery-one). Auth is handled by the
// host (session-token header / gated cookie); the plugin never touches
// browser storage or builds Authorization headers itself.
var D1REST = null

function d1RelPath(url) {
  var p = String(url || '')
  if (typeof BASE !== 'undefined' && BASE && p.indexOf(BASE) === 0) return p.slice(BASE.length) || '/'
  var pre = '/api/plugins/hermes-discovery-one'
  if (p.indexOf(pre) === 0) return p.slice(pre.length) || '/'
  return p
}

async function d1FetchJSON(url) {
  if (D1REST) return D1REST(d1RelPath(url))
  var res = await fetch(url, { credentials: 'same-origin' })
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url)
  return res.json()
}

// A régi bundle fejlécének definíciói, most ESM-ként:
var R = React
var h = React.createElement
var useState = React.useState
var useEffect = React.useEffect
var useRef = React.useRef
var useMemo = React.useMemo
var useCallback = React.useCallback
var fetchJSON = d1FetchJSON

// --- begin vendored MissionControl (v0.9.0 UI, body unchanged) ---
var SDK = {
  React: React,
  hooks: { useState: React.useState, useEffect: React.useEffect, useRef: React.useRef, useMemo: React.useMemo, useCallback: React.useCallback },
  fetchJSON: d1FetchJSON,
  utils: { timeAgo: d1TimeAgo }
}
// Base-path aware: behind a path-prefix reverse proxy (e.g. https://host/hermes/) the
// server injects window.__HERMES_BASE_PATH__ into the app shell; a bare "/api/..." URL
// would then miss the prefix and 404. Direct :9119 access leaves the global empty.
var BP = "";
try { BP = String((typeof window !== "undefined" && window.__HERMES_BASE_PATH__) || ""); } catch (e) { BP = ""; }
BP = BP.replace(/\/+$/, "");
var BASE = BP + "/api/plugins/hermes-discovery-one";
  var WINDOWS = [["5m", 5], ["1h", 60], ["6h", 360], ["24h", 1440], ["All", 0]];
  var FONT_SIZES = [["S", 12.5], ["M", 14], ["L", 16]];
  var REFRESH_OPTS = [["15s", 15], ["30s", 30], ["1m", 60], ["5m", 300], ["Off", 0]];
  var SORT_KEYS = [["Discovery", "discovery"], ["Name", "name"], ["Last run", "last"],
                   ["Messages", "msgs"], ["Tokens", "tok"]];
  var TS_RANGES = [["5m", 5], ["1h", 60], ["6h", 360], ["24h", 1440],
                   ["7d", 10080], ["30d", 43200]];
  var SPARK_RANGES = [["5 m", 5, 10], ["1 h", 60, 10], ["24 h", 1440, 24],
                      ["7 d", 10080, 28], ["30 d", 43200, 30], ["All", 0, 48]];
  var LS_KEY = "hermes-discovery-one-settings";
  // 0.8.0: one-time migration away from a corrupted legacy storage key
  // (U+2026 mojibake introduced by an earlier bad patch). Stored user
  // preferences survive the rename; the dead key is removed afterwards.
  try {
    var _legacyKey = "hermes\u2026ings";
    var _legacy = window.localStorage.getItem(_legacyKey);
    if (_legacy !== null) {
      if (!window.localStorage.getItem(LS_KEY))
        window.localStorage.setItem(LS_KEY, _legacy);
      window.localStorage.removeItem(_legacyKey);
    }
  } catch (e) {}


  // ── 0.9.0 prefs: cookie-first, per-page scoping, localStorage mirror ──
  // Cookies (path=/, 1-year max-age) survive browser restarts and session
  // changes; localStorage stays as a same-browser mirror + migration base.
  // Scopes: global chrome (fs/dense/rsec), fleet view (sort/sortDir/
  // sparkRange), metrics view (mins) — each page's controls persist on
  // their OWN cookie so views never clobber each other.
  var CK_GLOBAL = ("d1-" + "prefs-" + "global");
  var CK_FLEET = ("d1-" + "prefs-" + "fleet");
  var CK_METRICS = ("d1-" + "prefs-" + "metrics");
  var CK_MAX_AGE = 31536000; // 1 year
  var CK_SCOPE_FIELDS = [
    [CK_GLOBAL, ["fs", "dense", "rsec"]],
    [CK_FLEET, ["sort", "sortDir", "sparkRange"]],
    [CK_METRICS, ["mins"]] ];
  function ckRead(name) {
    try {
      var m = String(window.document.cookie || "").match(
        "(?:^|;\\s*)" + name + "=([^;]*)");
      if (!m) return null;
      var o = JSON.parse(decodeURIComponent(m[1]));
      return (o && typeof o === "object") ? o : null;
    } catch (e) { return null; }
  }
  function ckWrite(name, obj) {
    try {
      window.document.cookie = name + "=" + encodeURIComponent(JSON.stringify(obj))
        + "; path=/; max-age=" + CK_MAX_AGE + "; SameSite=Lax";
    } catch (e) {}
  }
  function lsRead() {
    try {
      var raw = window.localStorage.getItem(LS_KEY);
      if (raw) { var o = JSON.parse(raw); if (o && typeof o === "object") return o; }
    } catch (e) {}
    return null;
  }
  function loadPrefs() {
    var out = lsRead() || {};
    // one-time migration: seed scoped cookies from the legacy blob
    CK_SCOPE_FIELDS.forEach(function (pair) {
      var cur = ckRead(pair[0]);
      if (cur) { pair[1].forEach(function (f) { if (f in cur) out[f] = cur[f]; }); return; }
      var seeded = {};
      var any = false;
      pair[1].forEach(function (f) { if (f in out) { seeded[f] = out[f]; any = true; } });
      if (any) { ckWrite(pair[0], seeded); pair[1].forEach(function (f) { if (f in seeded) out[f] = seeded[f]; }); }
    });
    return out;
  }
  function savePrefs(o) {
    try { window.localStorage.setItem(LS_KEY, JSON.stringify(o)); } catch (e) {}
    CK_SCOPE_FIELDS.forEach(function (pair) {
      var seeded = {}, any = false;
      pair[1].forEach(function (f) {
        if (Object.prototype.hasOwnProperty.call(o, f)) { seeded[f] = o[f]; any = true; } });
      if (any) ckWrite(pair[0], seeded);
    });
  }

  function ago(ts) {
    if (!ts) return "never";
    if (SDK.utils && SDK.utils.timeAgo) { try { return SDK.utils.timeAgo(ts); } catch (e) {} }
    var d = Date.now() / 1000 - ts;
    if (d < 60) return Math.floor(d) + "s ago";
    if (d < 3600) return Math.floor(d / 60) + "m ago";
    if (d < 86400) return Math.floor(d / 3600) + "h ago";
    return Math.floor(d / 86400) + "d ago";
  }
  function hhmmss(ts) {
    if (!ts) return "?";
    var dt = new Date(ts * 1000), p = function (n) { return (n < 10 ? "0" : "") + n; };
    var now = new Date();
    var sameDay = dt.getFullYear() === now.getFullYear()
      && dt.getMonth() === now.getMonth() && dt.getDate() === now.getDate();
    if (sameDay) return p(dt.getHours()) + ":" + p(dt.getMinutes()) + ":" + p(dt.getSeconds());
    return p(dt.getMonth() + 1) + "-" + p(dt.getDate()) + " "
      + p(dt.getHours()) + ":" + p(dt.getMinutes());
  }
  function fmtGap(g) {
    if (g < 2000) return "+" + g + "ms";
    if (g < 120000) return "+" + Math.round(g / 1000) + "s";
    if (g < 3600000) return "+" + Math.round(g / 60000) + "m";
    return "+" + (g / 3600000).toFixed(1) + "h";
  }
  function tok(n) {
    n = n || 0;
    if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(0) + "k";
    return String(n);
  }
  // ── changed-since-last-poll memory ───────────────────────────────────
  // Dedup semantics borrowed from fleet-watchdog practice: a poll reports
  // only what MOVED since the previous poll — new, cleared, or changed.
  // Identical consecutive polls mark nothing. Module-scoped so marks
  // survive re-renders and view switches within one dashboard session.
  var DELTA_MEM = {};
  function deltaMem(key, val) {
    DELTA_MEM[key] = val;
    var ks = Object.keys(DELTA_MEM);
    while (ks.length > 64) { delete DELTA_MEM[ks[0]]; ks = Object.keys(DELTA_MEM); }
  }
  var FETCH_SEQ = 0;
  function useAsync(url) {
    var st = useState({ data: null, err: null, loading: true, seq: 0 }), s = st[0], setS = st[1];
    useEffect(function () {
      var alive = true;
      setS({ data: null, err: null, loading: true, seq: s.seq });
      fetchJSON(url).then(function (d) {
        if (alive) setS({ data: d, err: null, loading: false, seq: ++FETCH_SEQ });
      })
        .catch(function (e) {
          if (alive) setS({ data: null, err: String(e.message || e), loading: false, seq: s.seq });
        });
      return function () { alive = false; };
    }, [url]);
    return s;
  }

  // ── ETHOS modal content (condensed from ETHOS.md, English) ──────────
  var ETHOS_SECTIONS = [
    { t: "Truth over comfort",
      b: "Nothing is shown that the engine did not record. Session states come\nonly from stored columns \u2014 no invented \u201ctyping\u2026\u201d ghosts. Where estimation\nis unavoidable (per-message tokens while the engine stores NULL), every\nestimated number wears a visible \u2248 marker. Measured and estimated values\nare never rendered identically." },
    { t: "Read-only, always",
      b: "Every database connection opens mode=ro. The plugin physically cannot\nmutate what it observes \u2014 an observatory that can also fire thrusters is\nnot an observatory. Every query is parameterized; nothing is interpolated\ninto SQL." },
    { t: "Numbers must reconcile",
      b: "Shown rows + hidden rows = total rows, always. Filtering adjusts a\nvisible counter, never silently deletes truth. If a number moved between\ntwo refreshes, the page can explain why." },
    { t: "Quarantine, don\u2019t decorate",
      b: "Gateway entries written by dead processes, or untouched beyond the\nstaleness horizon, are counted and set aside (\u201cN stale ignored\u201d) \u2014 never\nrendered as live connectivity. A green chip for a channel whose writer died\nmonths ago is a calm lie; this plugin exists to prevent those." },
    { t: "No telemetry, no egress",
      b: "Zero outbound network calls. Your session data, peer names and token\ncounts stay exactly where you put them: in your local state.db." },
    { t: "Small enough to audit",
      b: "The rule was never \u201cone file.\u201d It is that a stranger can\naudit the whole thing in one sitting: no build step, no minification,\nno generated blobs, no npm dependencies in the shipped artifact, every\nline hand-written and reachable from the manifest. When a surface\noutgrows the budget it splits along semantic seams \u2014 never into a\nframework. The file count is not the virtue; the sitting is." },
    { t: "Fail visibly",
      b: "Errors render as errors, with their message. A blank tab is a lie by\nomission. Unknown is rendered as unknown (\u2014), never as zero; a stopped\nservice says STOPPED rather than borrow a live neighbor\u2019s lamp." }
  ];

  // ── chrome ────────────────────────────────────────────────────────────
  function Crumbs(props) {
    var items = props.items || [];
    return h("div", { className: "mc-crumbs" },
      items.map(function (it, i) {
        return h(R.Fragment, { key: i },
          i > 0 ? h("span", { className: "mc-sep" }, "\u203a") : null,
          it.onClick
            ? h("button", { className: "mc-crumb lvl" + Math.min(i, 3), onClick: it.onClick }, it.label)
            : h("span", { className: "mc-crumb cur lvl" + Math.min(i, 3), "aria-current": "page" }, it.label));
      }));
  }
  function Seg(options, value, onChange) {
    return h("div", { className: "mc-seg" }, options.map(function (o) {
      return h("button", { key: String(o[1]), className: value === o[1] ? "on" : "",
        onClick: function () { onChange(o[1]); } }, o[0]);
    }));
  }
  function Chip(text, kind, key) { return h("span", { className: "mc-chip " + (kind || ""), key: key }, text); }
  var CHAN_ORDER = ["matrix", "telegram", "signal", "discord", "slack", "whatsapp",
                    "kanban", "cron", "subagent", "oneshot", "tui", "cli", "webhook", "local"];
  function ChanChip(src, count, key) {
    var s = (src || "local").toLowerCase();
    var cls = "mc-chan ch-" + s;
    if (CHAN_ORDER.indexOf(s) < 0) cls += " ch-other";
    return h("span", { className: cls, key: key, title: s + (count != null ? ": " + count + " sessions" : "") },
      s + (count != null ? " " + count : ""));
  }
  function ErrBox(props) { return h("div", { className: "mc-empty" }, "Error: " + props.err); }
  function Loader() { return h("div", { className: "mc-empty" }, "Loading\u2026"); }
  function RefreshBtn(props) {
    return h("button", { className: "mc-navbtn", onClick: props.onClick, title: "Reload now" },
      "\u27f3 Refresh");
  }

  // ── L0 fleet ──────────────────────────────────────────────────────────
  function FleetView(props) {
    var s = useAsync(BASE + "/overview?_r=" + props.nonce);
    // 0.7.0: the main screen answers "how is this agent doing?" with an
    // activity graph per card — not two unexplained cumulative sums.
    var srInit = loadPrefs().sparkRange;
    var spr0 = useState(srInit != null ? srInit : 1440), sparkMin = spr0[0], setSparkMin = spr0[1];
    var spark = useAsync(BASE + "/fleet/spark?minutes=" + sparkMin
      + "&points=" + sparkPts(sparkMin) + "&_r=" + props.nonce);
    var dl = useState(null), deltas = dl[0], setDeltas = dl[1];
    // Agent ordering: discovery order by default; user choice + direction
    // persisted in prefs (a stable preference, unlike transient filters).
    var sk0 = useState(loadPrefs().sort || "discovery"), sortKey = sk0[0], setSortKey = sk0[1];
    var sd0 = useState(loadPrefs().sortDir || "desc"), sortDir = sd0[0], setSortDir = sd0[1];
    function pickSort(k) {
      setSortKey(k);
      savePrefs(Object.assign(loadPrefs(), { sort: k, sortDir: sortDir }));
    }
    function flipDir() {
      var d = sortDir === "desc" ? "asc" : "desc";
      setSortDir(d);
      savePrefs(Object.assign(loadPrefs(), { sortDir: d }));
    }
    var sorted = ((s.data && s.data.profiles) || []).slice();
    if (sortKey !== "discovery") {
      var mul = sortDir === "asc" ? 1 : -1;
      var val = {
        name: function (p) { return String(p.name || ""); },
        last: function (p) { return p.last_active || 0; },
        msgs: function (p) { return (p.counts || {}).messages || 0; },
        tok: function (p) { var c = p.counts || {}; return (c.in_tok || 0) + (c.out_tok || 0); }
      }[sortKey] || function () { return 0; };
      sorted.sort(function (a, b) {
        var va = val(a), vb = val(b);
        if (typeof va === "string") return mul * va.localeCompare(vb);
        return mul * (va - vb);
      });
    }
    // Diff each completed poll against the previous one. Guarded by a
    // poll counter (nonce), never by object identity: the same poll can
    // only ever be counted once, and identical polls mark nothing.
    useEffect(function () {
      if (s.loading || !s.data || !s.data.profiles) return;
      var rec = DELTA_MEM.fleet;
      if (rec && rec.seen === s.seq) return;
      var next = {}, changed = {};
      s.data.profiles.forEach(function (p) {
        var gw = p.gateway || {};
        next[p.name] = JSON.stringify([gw.state, gw.mode,
          (gw.channels || []).map(function (c) { return c.name + ":" + c.state; }),
          p.counts && p.counts.open, p.counts && p.counts.sessions]);
      });
      var nChanged = 0;
      if (rec) {
        Object.keys(next).forEach(function (k) {
          if (rec.fps[k] === undefined || rec.fps[k] !== next[k]) { changed[k] = true; nChanged++; }
        });
        Object.keys(rec.fps).forEach(function (k) {
          if (next[k] === undefined) { changed[k] = true; nChanged++; }
        });
      }
      deltaMem("fleet", { seen: s.seq, fps: next });
      setDeltas(nChanged ? { names: changed, n: nChanged } : null);
    }, [s.seq, s.loading, s.data]);
    return h("div", null,
      h("div", { className: "mc-toolbar" },
        RefreshBtn({ onClick: props.onRefresh }),
        h("span", { className: "mc-toggle-lbl" }, "Order:"),
        Seg(SORT_KEYS, sortKey, pickSort),
        h("button", { className: "mc-navbtn", onClick: flipDir,
          title: sortDir === "desc" ? "descending — click for ascending"
                                    : "ascending — click for descending" },
          sortDir === "desc" ? "\u2193 desc" : "\u2191 asc"),
        h("span", { className: "mc-toggle-lbl" }, "Graph:"),
        Seg(SPARK_RANGES, sparkMin, function (v) {
          setSparkMin(v);
          savePrefs(Object.assign(loadPrefs(), { sparkRange: v }));
        }),
        deltas ? h("span", { className: "mc-chip attn", key: "delta",
          title: "profiles whose gateway state, channels or counts moved "
               + "since the previous poll" },
          "\u0394 " + deltas.n + " changed since last poll") : null),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) :
      h("div", { className: "mc-grid" }, sorted.map(function (p) {
        var gw = p.gateway || {};
        var dot = !p.has_db ? "unknown" : (gw.state === "running" ? "ok" : "off");
        var chans = gw.channels || [];
        var isDelta = deltas && deltas.names[p.name];
        return h("div", { key: p.name,
          className: "mc-card" + (isDelta ? " mc-delta" : ""),
          title: isDelta ? "changed since the previous poll" : "",
          onClick: function () { props.onOpen(p.name); } },
          h("div", { className: "mc-row" },
            h("span", { className: "mc-pname" }, p.name),
            h("span", { className: "mc-status " + (gw.state || "unknown") },
              (gw.state || "\u2014") + (gw.mode ? " \u00b7 " + gw.mode : "")),
            h("span", { className: "mc-dot " + dot })),
          h("div", { className: "mc-tiles" },
            Tile(ago(p.last_active), "last activity"),
            h("div", { className: "mc-tile", key: "sess",
              title: "Total sessions in the store, INCLUDING archived/hidden "
                   + "(those are excluded from the listing)" },
              h("div", { className: "mc-num" }, String(p.counts.sessions)),
              h("div", { className: "mc-lbl" }, "sessions (incl. arch.)")),
            Tile(String(p.counts.open != null ? p.counts.open : "?"), "open"),
          // 0.9.0: the in/out tile FOLLOWS the graph range — windowed
          // engine-recorded session tokens from /fleet/spark (exact), with
          // the lifetime sum kept in the tooltip for continuity.
          (function () {
            var sd = spark.data && spark.data.profiles
              ? spark.data.profiles[p.name] : null;
            if (!sd || sd.win_in == null) return null;
            var lbl = rangeLbl(sparkMin) + " in/out";
            return h("div", { className: "mc-tile", key: "wintok",
              title: "Engine-recorded input/output tokens of the "
                + (sparkMin === 0 ? "ENTIRE history" : rangeLbl(sparkMin) + " window")
                + " (" + sd.win_sessions + " session"
                + (sd.win_sessions === 1 ? "" : "s") + "), summed from the "
                + "sessions table — exact figures, not estimates. Lifetime "
                + "cumulative: " + tok(p.counts.in_tok) + "/" + tok(p.counts.out_tok)
                + " (prompt tokens resend each turn, so this grows fast)." },
              h("div", { className: "mc-num" },
                tok(sd.win_in) + "/" + tok(sd.win_out)),
              h("div", { className: "mc-lbl" }, lbl));
          })()),
          SparkRow({ minutes: sparkMin, loading: spark.loading, err: spark.err,
            data: spark.data && spark.data.profiles ? spark.data.profiles[p.name] : null }),
          h("div", { className: "mc-chips" },
            chans.map(function (c) {
              var kind = c.attention ? "attn" : (c.state === "connected" ? "ok"
                : (c.state === "error" || c.error ? "err" : ""));
              return Chip((c.attention ? "\u26a0 " : "") + c.name + "\u00b7" + c.state, kind, c.name);
            }),
            gw.stale_ignored ? h("span", { key: "stale", className: "mc-chip stale",
              title: "entries written by dead processes \u2014 historic, not current truth" },
              gw.stale_ignored + " stale ignored") : null,
            gw.version ? Chip("v" + gw.version, "", "ver") : null,
            p.is_default ? Chip("root", "", "root") : null),
          h("div", { className: "mc-chans" }, (p.sources || []).map(function (sc) {
            return ChanChip(sc.src, sc.n, sc.src);
          })));
      })));
  }
  function Tile(num, lbl, title) {
    return h("div", { className: "mc-tile", title: title || "" },
      h("div", { className: "mc-num" }, num), h("div", { className: "mc-lbl" }, lbl));
  }

  // ── L1a fleet sparkline (0.7.0, reworked 0.8.0): honest activity graph
  // per card, ranges 5 m … 90 d. The caption ALWAYS carries the exact
  // numbers (Σ msgs, [≈]tok, peak/bucket) — nothing hides behind a hover;
  // windows of ≤12 buckets print the per-bucket count above each bar;
  // three axis timestamps (HTML row, not SVG text — preserveAspectRatio
  // ="none" would stretch glyphs) anchor start/middle/end of the window.
  // Absence of activity is data: quiet windows say so. ──
  function rangeLbl(m) {
    if (m === 0) return "All";
    for (var i = 0; i < SPARK_RANGES.length; i++)
      if (SPARK_RANGES[i][1] === m) return SPARK_RANGES[i][0];
    return m < 60 ? m + " min" : Math.round(m / 60) + " h";
  }
  function sparkPts(m) {
    for (var i = 0; i < SPARK_RANGES.length; i++)
      if (SPARK_RANGES[i][1] === m) return SPARK_RANGES[i][2];
    return 24;
  }
  function SparkRow(pr) {
    var cap = rangeLbl(pr.minutes);
    if (pr.loading)
      return h("div", { className: "mc-sparkrow" },
        h("div", { className: "mc-spark-cap" }, cap + " activity \u00b7 \u2026"));
    if (pr.err)
      return h("div", { className: "mc-sparkrow" },
        h("div", { className: "mc-spark-empty" }, "graph unavailable: " + pr.err));
    var d = pr.data;
    if (d == null)
      return h("div", { className: "mc-sparkrow" },
        h("div", { className: "mc-spark-cap" }, cap + " activity"),
        h("div", { className: "mc-spark-empty" }, "no state.db \u2014 nothing to plot"));
    var bs = d.buckets || [];
    var anyN = false;
    bs.forEach(function (b) { if (b.n > 0) anyN = true; });
    if (!anyN)
      return h("div", { className: "mc-sparkrow" },
        h("div", { className: "mc-spark-cap" }, cap + " activity"),
        h("div", { className: "mc-spark quiet" }, "quiet \u2014 0 messages in window"));
    var totN = 0, totTok = 0, peak = 0;
    bs.forEach(function (b) { totN += b.n; totTok += b.tok; if (b.n > peak) peak = b.n; });
    var maxN = Math.max(peak, 1);
    var est = !d.engine_populated;
    var W = 260, H = 40, BASE = H - 4, MAXH = 22, bw = W / bs.length;
    var showNums = bs.length <= 12;
    var els = [];
    bs.forEach(function (b, i) {
      var hh = Math.max(b.n ? 2 : 0, Math.round((b.n / maxN) * MAXH));
      els.push(h("g", { key: i },
        h("rect", { x: (i * bw + 0.4).toFixed(1), y: BASE - hh,
          width: Math.max(1, bw - 0.8).toFixed(1), height: hh,
          className: "mc-sparkbar" },
          h("title", null, hhmmss(b.t) + " \u00b7 " + b.n + " msgs \u00b7 "
            + (est ? "\u2248" : "") + b.tok + " tok")),
        (showNums && b.n > 0)
          ? h("text", { x: (i * bw + bw / 2).toFixed(1), y: BASE - hh - 2,
              className: "mc-sparknum", textAnchor: "middle" }, String(b.n))
          : null));
    });
    var mid = bs.length > 2 ? Math.floor((bs.length - 1) / 2) : -1;
    return h("div", { className: "mc-sparkrow" },
      h("div", { className: "mc-spark-cap" },
        cap + " \u00b7 \u03a3 " + totN + " msgs \u00b7 "
        + (est ? "\u2248" : "") + tok(totTok) + " tok \u00b7 peak " + peak + "/bucket"),
      h("svg", { viewBox: "0 0 " + W + " " + H, className: "mc-spark",
        role: "img",
        "aria-label": cap + " message activity, \u03a3 " + totN + " messages, peak "
        + peak + " per bucket", preserveAspectRatio: "none" }, els),
      h("div", { className: "mc-sparkt" },
        h("span", null, hhmmss(bs[0].t)),
        mid >= 0 ? h("span", null, hhmmss(bs[mid].t)) : null,
        h("span", null, hhmmss(bs[bs.length - 1].t))));
  }

  // ── L1b agent metrics (time-series graph) ─────────────────────────────
  function bucketSizeLbl(s) {
    if (s == null) return "\u2014";
    if (s < 60) return s + " s";
    if (s < 3600) return Math.round(s / 60) + " min";
    var hh = s / 3600;
    return (hh >= 10 ? Math.round(hh) : Math.round(hh * 10) / 10) + " h";
  }
  function MetricChart(pr) {
    var d = pr.data;
    if (!d || !d.buckets || !d.buckets.length)
      return h("div", { className: "mc-empty" }, "No buckets returned.");
    var bs = d.buckets, W = 640, H = 150, PAD = 4;
    var maxN = 1, maxT = 1;
    bs.forEach(function (b) { if (b.n > maxN) maxN = b.n; if (b.tok > maxT) maxT = b.tok; });
    var bw = (W - PAD * 2) / bs.length;
    // Range-aware ticks: HH:MM:SS under 30 min span, HH:MM up to two days,
    // DD.MM. beyond — and repeats suppressed, so 6-second buckets don't
    // print the same minute eight times in a row.
    var spanS = bs[bs.length - 1].t - bs[0].t;
    var p2 = function (n) { return ("0" + n).slice(-2); };
    function tickFmt(t) {
      var dt = new Date(t * 1000);
      if (spanS <= 1800)
        return p2(dt.getHours()) + ":" + p2(dt.getMinutes()) + ":" + p2(dt.getSeconds());
      if (spanS <= 172800)
        return p2(dt.getHours()) + ":" + p2(dt.getMinutes());
      return p2(dt.getDate()) + "." + p2(dt.getMonth() + 1) + ".";
    }
    var step = Math.max(1, Math.ceil(bs.length / 8)), lastLbl = null;
    var bars = [];
    bs.forEach(function (b, i) {
      var x = PAD + i * bw;
      var hh = Math.max(b.n ? 2 : 0, Math.round((b.n / maxN) * (H - 24)));
      var ht = Math.max(b.tn ? 1 : 0, Math.round((b.tn / maxN) * (H - 24)));
      var lbl = tickFmt(b.t);
      var showLbl = i % step === 0 && lbl !== lastLbl;
      if (showLbl) lastLbl = lbl;
      bars.push(h("g", { key: i },
        h("rect", { x: x + 0.5, y: H - 16 - hh, width: Math.max(1, bw - 1), height: hh,
          className: "mc-bar" },
          h("title", null, hhmmss(b.t) + " \u00b7 " + b.n + " msgs (" + b.tn + " tool) \u00b7 "
            + (d.engine_populated ? "" : "\u2248") + b.tok + " tok")),
        b.tn ? h("rect", { x: x + 0.5, y: H - 16 - ht, width: Math.max(1, bw - 1),
          height: ht, className: "mc-bar-tool" }) : null,
        showLbl ? h("text", { x: x + bw / 2, y: H - 4, className: "mc-barlbl",
          textAnchor: "middle" }, lbl) : null));
    });
    // token sparkline under the bars, own scale
    var tp = bs.map(function (b, i) {
      var x = PAD + i * bw + bw / 2;
      var y = H - 20 - (b.tok / maxT) * 34;
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    // No preserveAspectRatio="none": it stretched bars AND tick text on
    // wide containers. Default "meet" keeps the 640x150 geometry exact;
    // the CSS height cap letterboxes instead of warping.
    return h("svg", { viewBox: "0 0 " + W + " " + H, className: "mc-chart",
        role: "img", "aria-label": "activity chart" },
      h("polyline", { points: tp, className: "mc-tokline", fill: "none" }),
      bars);
  }
  function MetricsView(pr) {
    var mi = loadPrefs().mins;
    var rm0 = useState(mi != null ? mi : 1440), mins = rm0[0], setMins = rm0[1];
    var url = BASE + "/profiles/" + encodeURIComponent(pr.profile)
      + "/timeseries?minutes=" + mins + "&_r=" + pr.nonce;
    var s = useAsync(url);
    return h("div", null,
      h("div", { className: "mc-toolbar" },
        RefreshBtn({ onClick: pr.onRefresh }),
        h("span", { className: "mc-toggle-lbl" }, "Range:"),
        Seg(TS_RANGES, mins, function (v) {
          setMins(v);
          savePrefs(Object.assign(loadPrefs(), { mins: v }));
        })),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) : (function () {
        var d = s.data || {};
        var t = d.totals || {};
        var est = !d.engine_populated;
        return h("div", null,
          h("div", { className: "mc-statstop" },
            Tile(String(t.n || 0), "messages"),
            Tile(String(t.tn || 0), "of them tool", "role='tool' rows inside the window"),
            Tile((est ? "\u2248" : "") + tok(t.tok || 0), "tokens" + (est ? " (est.)" : ""),
              est ? "char estimate ~4 chars/token \u2014 engine recorded none in window"
                  : "engine-recorded token_count sums"),
            Tile(bucketSizeLbl(d.bucket_s), "bucket size",
              "each bar aggregates this much wall-clock time")),
          d.note ? h("div", { className: "mc-note" }, d.note) : null,
          h(MetricChart, { data: d }));
      })());
  }

  // ── L1 profile: tab dispatcher (Sessions | Metrics) ───────────────────
  // One useState only here; the sessions half lives in its own component so
  // the hook order never depends on the active tab (rules of hooks).
  function ProfileView(props) {
    var tb0 = useState("sessions"), tab = tb0[0], setTab = tb0[1];
    return h("div", null,
      h("div", { className: "mc-toolbar mc-tabsbar" },
        Seg([["Sessions", "sessions"], ["Metrics", "metrics"]], tab, setTab)),
      tab === "metrics"
        ? h(MetricsView, { profile: props.profile, nonce: props.nonce,
            onRefresh: props.onRefresh })
        : h(SessionsList, props));
  }
  function SessionsList(props) {
    var p = props.params;
    var url = BASE + "/profiles/" + encodeURIComponent(props.profile)
      + "/sessions?w=" + p.w + "&u=" + encodeURIComponent(p.u) + "&limit=50&_r=" + props.nonce;
    var s = useAsync(url);
    var q = useState(p.u), localQ = q[0], setLocalQ = q[1];
    useEffect(function () { setLocalQ(p.u); }, [p.u]);
    useEffect(function () {
      if (localQ === p.u) return;
      var t = setTimeout(function () { props.onParams({ u: localQ }); }, 300);
      return function () { clearTimeout(t); };
    }, [localQ]);
    // Row-level delta, guarded by poll counter + parameter signature:
    // filter/window changes silently re-baseline (they are not movement);
    // each completed poll is evaluated exactly once.
    var dl = useState(null), deltas = dl[0], setDeltas = dl[1];
    useEffect(function () {
      if (s.loading || !s.data || !s.data.sessions) return;
      var sigKey = "profile:" + props.profile;
      var sig = p.w + "|" + p.u;
      var rec = DELTA_MEM[sigKey];
      if (rec && rec.seen === s.seq && rec.sig === sig) return;
      var cur = {};
      s.data.sessions.forEach(function (sm) {
        cur[sm.id] = JSON.stringify([sm.state, sm.msgs,
          sm.last > 0 ? Math.floor(sm.last / 60) : 0]);
      });
      var marks = {}, n = 0;
      if (rec && rec.sig === sig) {
        Object.keys(cur).forEach(function (id) {
          if (rec.fps[id] === undefined || rec.fps[id] !== cur[id]) { marks[id] = true; n++; }
        });
        Object.keys(rec.fps).forEach(function (id) {
          if (cur[id] === undefined) { marks[id] = true; n++; }
        });
      }
      deltaMem(sigKey, { seen: s.seq, sig: sig, fps: cur });
      setDeltas(n ? { marks: marks, n: n } : null);
    }, [s.seq, p.w, p.u, s.loading, s.data]);

    return h("div", null,
      h("div", { className: "mc-toolbar" },
        Seg(WINDOWS, p.w, function (v) { props.onParams({ w: v }); }),
        h("input", { className: "mc-search", placeholder: "filter: peer, title, user\u2026",
          value: localQ, onChange: function (e) { setLocalQ(e.target.value); } }),
        RefreshBtn({ onClick: props.onRefresh }),
        deltas ? h("span", { className: "mc-chip attn", key: "delta",
          title: "sessions whose state, message count or recency moved since "
               + "the previous poll (filter/window changes are not movement)" },
          "\u0394 " + deltas.n + " changed since last poll") : null),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) :
        (!s.data.sessions.length
          ? h("div", { className: "mc-empty" }, "No sessions in this window/filter.")
          : h("div", null, s.data.sessions.map(function (sm) {
              var isDelta = deltas && deltas.marks[sm.id];
              return h("div", { key: sm.id,
                className: "mc-sessrow" + (isDelta ? " mc-delta" : ""),
                title: isDelta ? "changed since the previous poll" : "",
                onClick: function () { props.onOpen(sm, s.data.sessions); } },
                h("div", null,
                  h("div", { className: "mc-stitle" },
                    ((sm.peer ? sm.peer + ": " : "") + (sm.title || "(untitled \u00b7 " + sm.id.slice(0, 12) + "\u2026)")).slice(0, 90)),
                  h("div", { className: "mc-meta" },
                    (function () {
                      var parts = [sm.model, ago(sm.last)].filter(Boolean);
                      return [ChanChip(sm.src, null, "c"), " " + parts.join(" \u00b7 ")];
                    })())),
                h("div", { className: "mc-sright" },
                  h("span", { className: "mc-state " + (sm.state || "unknown"),
                    title: sm.state_note || sm.state || "" }, sm.state || "?"),
                  h("div", { className: "mc-snums" },
                    sm.msgs + " msg \u00b7 " + sm.tools + " tool \u00b7 "
                    + tok(sm.in_tok) + "\u25b8" + tok(sm.out_tok) + "\u25c2 tok")));
            }))));
  }

  // ── L2 session timeline ───────────────────────────────────────────────
  function ToolResult(pr) {
    // Parsed role='tool' envelope: metadata badges + substance, collapsible.
    var tr = pr.tr;
    var ex0 = useState({}), ex = ex0[0], setEx = ex0[1];
    var open = !!ex.open;
    var f = tr.fields || {};
    var badge = function (k, v, cls) {
      return h("span", { key: k, className: "mc-trb " + (cls || "") },
        k + ": " + String(v));
    };
    var badges = [];
    if (f.exit_code !== undefined)
      badges.push(badge("exit", f.exit_code, Number(f.exit_code) === 0 ? "ok" : "err"));
    if (f.success !== undefined)
      badges.push(badge("success", f.success ? "yes" : "no", f.success ? "ok" : "err"));
    if (f.lint) badges.push(badge("lint", f.lint, /error/i.test(String(f.lint)) ? "err" : ""));
    if (f.status) badges.push(badge("status", f.status));
    if (f.error) badges.push(badge("error", String(f.error).slice(0, 80), "err"));
    if (f.files_modified !== undefined) badges.push(badge("files", f.files_modified));
    if (f.bytes_written !== undefined) badges.push(badge("bytes", f.bytes_written));
    if (f.verified !== undefined) badges.push(badge("verified", f.verified ? "yes" : "no"));
    var body = tr.text || "";
    var long = body.length > 400;
    return h("div", { className: "mc-tres" },
      badges.length ? h("div", { className: "mc-trbs" }, badges) : null,
      body ? h("div", null,
        h("div", { className: "mc-body pre" + (long && !open ? " clamped" : ""),
          onClick: long ? function () {
            var n = Object.assign({}, ex); n.open = !n.open; setEx(n);
          } : null },
          body.slice(0, long && !open ? 400 : body.length)
            + (long && !open ? " \u2026" : "")
            + (tr.trunc ? " \u2026[clipped at server limit]" : "")),
        long ? h("button", { className: "mc-navbtn mc-trmore",
          onClick: function () {
            var n = Object.assign({}, ex); n.open = !n.open; setEx(n);
          } }, open ? "collapse" : "show full response") : null)
        : h("span", { className: "mc-body" }, "(empty response)"));
  }
  function SessionView(props) {
    var p = props.params;
    var ft0 = useState(false), fullTxt = ft0[0], setFullTxt = ft0[1];
    var url = BASE + "/sessions/" + encodeURIComponent(props.session.id)
      + "/messages?mc_profile=" + encodeURIComponent(props.profile)
      + "&w=" + p.w + "&scope=" + p.scope + "&limit=300"
      + (fullTxt ? "&full=true" : "") + "&_r=" + props.nonce;
    var s = useAsync(url);
    var exp = useState({}), expanded = exp[0], setExpanded = exp[1];
    var hr = useState({}), hiddenRoles = hr[0], setHiddenRoles = hr[1];
    var sibs = props.sessions || [];
    var idx = -1;
    for (var i = 0; i < sibs.length; i++) { if (sibs[i].id === props.session.id) { idx = i; break; } }
    var nav = function (delta) {
      var nxt = sibs[idx + delta];
      if (nxt) props.onOpen(nxt);
    };
    var msgs = (s.data && s.data.messages) || [];
    // New-message delta, guarded by poll counter + parameter signature:
    // only unseen message ids count; scope/window changes re-baseline
    // silently (a filter change is not movement).
    var dl = useState(null), deltas = dl[0], setDeltas = dl[1];
    useEffect(function () {
      if (s.loading || !s.data || !s.data.messages) return;
      var sigKey = "session:" + props.session.id;
      var sig = p.w + "|" + p.scope;
      var rec = DELTA_MEM[sigKey];
      if (rec && rec.seen === s.seq && rec.sig === sig) return;
      var seen = {};
      msgs.forEach(function (m) { seen[m.id] = true; });
      var fresh = {}, n = 0;
      if (rec && rec.sig === sig) {
        msgs.forEach(function (m) {
          if (!rec.ids[m.id]) { fresh[m.id] = true; n++; }
        });
      }
      deltaMem(sigKey, { seen: s.seq, sig: sig, ids: seen });
      setDeltas(n ? { fresh: fresh, n: n } : null);
    }, [s.seq, p.w, p.scope, s.loading, s.data]);
    var rolesPresent = [];
    msgs.forEach(function (m) { if (rolesPresent.indexOf(m.role) < 0) rolesPresent.push(m.role); });

    return h("div", null,
      h("div", { className: "mc-toolbar" },
        ChanChip(props.session.src, null, "chan"),
        Seg(WINDOWS, p.w, function (v) { props.onParams({ w: v }); }),
        h("span", { className: "mc-toggle-lbl" }, "Messages:"),
        Seg([["window only", "window"], ["full history", "session"]],
          p.scope, function (v) { props.onParams({ scope: v }); }),
        rolesPresent.length > 1 ? h("span", { className: "mc-roles" },
          rolesPresent.map(function (rl) {
            return h("button", { key: rl, className: "mc-pill" + (hiddenRoles[rl] ? "" : " on"),
              title: "toggle role visibility",
              onClick: function () {
                var n = Object.assign({}, hiddenRoles); n[rl] = !n[rl]; setHiddenRoles(n);
              } }, rl);
          })) : null,
        h("button", { className: "mc-navbtn", disabled: idx <= 0,
          onClick: function () { nav(-1); } }, "\u2190 prev"),
        h("button", { className: "mc-navbtn", disabled: idx < 0 || idx >= sibs.length - 1,
          onClick: function () { nav(1); } }, "next \u2192"),
        h("button", { className: "mc-navbtn" + (fullTxt ? " on" : ""),
          title: fullTxt
            ? "FULL TEXT on: bodies up to 100k chars, tool results parsed whole"
            : "clipped at 6k chars — click for full text",
          onClick: function () { setFullTxt(!fullTxt); } },
          fullTxt ? "full \u2713" : "full"),
        RefreshBtn({ onClick: props.onRefresh })),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) : h("div", null,
        h("div", { className: "mc-statstop" },
          deltas ? h("span", { className: "mc-chip attn", key: "delta",
            title: "messages that arrived since the previous poll of this "
                 + "view (scope/window changes re-baseline silently)" },
            "\u0394 " + deltas.n + " new") : null,
          s.data.counters.shown + " messages shown",
          (function () {
            var hid = msgs.filter(function (m) { return hiddenRoles[m.role]; }).length;
            return hid ? " \u00b7 " + hid + " hidden by role filter" : "";
          })(),
          s.data.scope === "window" && s.data.window_min
            ? " \u00b7 window: " + s.data.window_min + " min" : " \u00b7 full history",
          s.data.counters.meta_hidden
            ? " \u00b7 " + s.data.counters.meta_hidden + " internal meta rows hidden (counted, not shown)" : "",
          " \u00b7 \u03a3 tok in/out/reasoning: " + tok(s.data.session.in_tok) + "/"
            + tok(s.data.session.out_tok) + "/" + tok(s.data.session.reas_tok),
          (function () {
            var ses = s.data.session, ts = s.data.token_semantics || {};
            var bits = [];
            if (ses.api_calls)
              bits.push("API calls: " + ses.api_calls + " (\u2248" + tok(ses.tok_per_call_in)
                + " in / " + tok(ses.tok_per_call_out) + " out per call)");
            if (!ts.engine_populated && ts.estimated_rows_shown)
              bits.push("per-msg tk \u2248 estimated (" + tok(ts.estimated_total_visible)
                + " total visible)");
            return bits.length ? " \u00b7 " + bits.join(" \u00b7 ") : "";
          })()),
        h("div", { className: "mc-timeline" }, msgs.filter(function (m) {
          return !hiddenRoles[m.role];
        }).map(function (m) {
          var roleLbl = m.role === "tool" && m.tool_name ? m.tool_name : m.role;
          var isOpen = !!expanded[m.id];
          var argsOpen = !!expanded["a" + m.id];
          var long = (m.content || "").length > 220;
          var ta = m.tool_args || [];
          var metrics = [];
          if (m.gap_ms != null) metrics.push(fmtGap(m.gap_ms));
          if (m.token_count) metrics.push({
            text: (m.token_estimated ? "\u2248" : "") + tok(m.token_count) + " tk",
            est: !!m.token_estimated,
            title: m.token_estimated
              ? "Estimated from ~4 chars/token (engine did not record per-message tokens)"
              : "Engine-recorded token count"});
          return h("div", { key: m.id,
            className: "mc-trow" + (deltas && deltas.fresh[m.id] ? " mc-delta" : ""),
            title: deltas && deltas.fresh[m.id] ? "arrived since the previous poll" : "" },
            h("span", { className: "mc-tt" }, hhmmss(m.ts)),
            h("span", { className: "mc-role " + m.role }, roleLbl),
            h("div", null,
              m.role === "user" ? h("span", { className: "mc-sender",
                title: m.sender
                  ? "Sender parsed from the message's gateway origin"
                  : "Session peer (per-message sender not recorded by the engine)" },
                "@" + (m.sender || s.data.session.peer || "?")) : null,
              ta.length ? h("div", { className: "mc-argrow" },
                ta.map(function (t, i) {
                  return h("span", { key: i, className: "mc-toolchip",
                    title: t.args_len > 0 ? "click to show arguments (" + t.args_len + " chars)" : "",
                    onClick: function (ev) {
                      ev.stopPropagation();
                      var n = Object.assign({}, expanded); n["a" + m.id] = !n["a" + m.id]; setExpanded(n);
                    } }, "\u2192 " + t.name + (t.args_len ? " \u25b8" : ""));
                }),
                argsOpen ? h("pre", { className: "mc-args" },
                  ta.map(function (t) { return "// " + t.name + "\n" + t.args + (t.args_trunc ? " \u2026[args truncated]" : ""); }).join("\n\n")) : null) : null,
              (!m.content && !ta.length && !m.tool_result) ? h("span", { className: "mc-body" }, "(empty)") : null,
              m.tool_result
                ? h(ToolResult, { tr: m.tool_result })
                : m.content ? h("div", {
                  className: "mc-body pre" + (long && !isOpen ? " clamped" : ""),
                  onClick: long ? function () {
                    var n = Object.assign({}, expanded); n[m.id] = !n[m.id]; setExpanded(n);
                  } : null
                }, m.content + (m.truncated ? " \u2026[truncated]" : "")) : null,
              metrics.length ? h("span", { className: "mc-metrics" },
                metrics.map(function (mt, i) {
                  var o = typeof mt === "string" ? { text: mt } : mt;
                  return h("span", { key: i, className: o.est ? "mc-metric-est" : "",
                    title: o.title || "" },
                    (i ? " \u00b7 " : "") + o.text);
                })) : null));
        }).reverse())));
  }

  // ── root ──────────────────────────────────────────────────────────────
  function MissionControl() {
    var prefsInit = loadPrefs();
    var v = useState({ level: "fleet" }), view = v[0], setView = v[1];
    var pm = useState({ w: 1440, scope: "session", u: "" }), params = pm[0], setParams = pm[1];
    var nc = useState(0), nonce = nc[0], setNonce = nc[1];
    var rsecInit = typeof prefsInit.rsec === "number" ? prefsInit.rsec : 30;
    var rs = useState(rsecInit), refreshSec = rs[0], setRefreshSec = rs[1];
    var cd = useState(rsecInit), countdown = cd[0], setCountdown = cd[1];
    var lu = useState(null), lastUpdated = lu[0], setLastUpdated = lu[1];
    var fz = useState(prefsInit.fs || 14), fontSize = fz[0], setFontSize = fz[1];
    var dn = useState(!!prefsInit.dense), dense = dn[0], setDense = dn[1];
    var eo = useState(false), ethosOpen = eo[0], setEthosOpen = eo[1];

    useEffect(function () {
      // merge, don't clobber: fleet sort prefs live in the same blob
      savePrefs(Object.assign(loadPrefs(),
        { fs: fontSize, dense: dense, rsec: refreshSec }));
    }, [fontSize, dense, refreshSec]);
    // ESC closes the ethos modal
    useEffect(function () {
      if (!ethosOpen) return;
      function onKey(e) { if (e.key === "Escape") setEthosOpen(false); }
      window.addEventListener("keydown", onKey);
      return function () { window.removeEventListener("keydown", onKey); };
    }, [ethosOpen]);
    // central ticker: 1s countdown -> nonce bump; views refetch on nonce
    useEffect(function () {
      if (!refreshSec) { setCountdown(0); return; }
      var c = refreshSec;
      setCountdown(c); setLastUpdated(Date.now());
      var iv = setInterval(function () {
        c -= 1;
        if (c <= 0) { setNonce(function (n) { return n + 1; }); }
        setCountdown(c <= 0 ? refreshSec : c);
      }, 1000);
      return function () { clearInterval(iv); };
    }, [nonce, refreshSec]);

    var onParams = function (patchObj) { setParams(Object.assign({}, params, patchObj)); };
    var onRefresh = function () { setLastUpdated(Date.now()); setNonce(nonce + 1); };

    var crumbs = [{ label: "\u25fc Fleet", onClick: function () { setView({ level: "fleet" }); } }];
    if (view.level !== "fleet") {
      crumbs.push({ label: view.profile,
        onClick: function () { setView({ level: "profile", profile: view.profile }); } });
    }
    if (view.level === "session") {
      crumbs.push({ label: (view.session.peer ? view.session.peer + ": " : "")
        + (view.session.title || view.session.id.slice(0, 12) + "\u2026") });
    }

    var body;
    if (view.level === "fleet") {
      body = h(FleetView, { nonce: nonce, onRefresh: onRefresh,
        onOpen: function (name) {
          // the search filter is DATA-scoped: switching agents clears it,
          // otherwise a stale filter silently empties the next profile
          setParams(Object.assign({}, params, { u: "" }));
          setView({ level: "profile", profile: name });
        } });
    } else if (view.level === "profile") {
      body = h(ProfileView, {
        profile: view.profile, params: params, nonce: nonce, onRefresh: onRefresh,
        onParams: onParams,
        onOpen: function (sm, list) { setView({ level: "session", profile: view.profile, session: sm, sessions: list || [] }); } });
    } else {
      body = h(SessionView, {
        profile: view.profile, session: view.session, sessions: view.sessions || [],
        params: params, nonce: nonce, onRefresh: onRefresh, onParams: onParams,
        onOpen: function (sm) { setView({ level: "session", profile: view.profile, session: sm, sessions: view.sessions || [] }); } });
    }
    return h("div", { className: "mc-root" + (dense ? " mc-dense" : ""),
        style: { fontSize: fontSize + "px" } },
      h("div", { className: "mc-titlebar" },
        h("span", { className: "mc-title" }, "Discovery One"),
        h("span", { className: "mc-sub" }, "profiles \u2192 sessions \u2192 timeline"),
        h("button", { className: "mc-navbtn mc-ethos-btn",
          onClick: function () { setEthosOpen(true); },
          title: "Read the operating principles of this plugin" }, "\u26a7 Ethos"),
        h("span", { className: "mc-live" },
          h("span", { className: "mc-seg" }, FONT_SIZES.map(function (o) {
            return h("button", { key: o[0], className: fontSize === o[1] ? "on" : "",
              onClick: function () { setFontSize(o[1]); }, title: "font size" }, o[0]);
          })),
          h("button", { className: "mc-navbtn", onClick: function () { setDense(!dense); },
            title: "toggle compact spacing" }, dense ? "Cozy" : "Compact"),
          h("span", { className: "mc-auto-lbl" }, "auto:"),
          Seg(REFRESH_OPTS, refreshSec, function (v) { setRefreshSec(v); }),
          h("span", { className: "mc-countdown" },
            refreshSec
              ? ("\u27f3 " + countdown + "s" + (lastUpdated ? " \u00b7 upd " + hhmmss(lastUpdated / 1000) : ""))
              : "manual only"))),
      h(Crumbs, { items: crumbs }), body,
      ethosOpen ? h("div", { className: "mc-ethos-backdrop",
        onClick: function () { setEthosOpen(false); } },
        h("div", { className: "mc-ethos-modal", role: "dialog", "aria-modal": "true",
          "aria-label": "Discovery One ethos",
          onClick: function (e) { e.stopPropagation(); } },
          h("div", { className: "mc-ethos-head" },
            h("span", { className: "mc-ethos-title" }, "ETHOS"),
            h("button", { className: "mc-navbtn",
              onClick: function () { setEthosOpen(false); },
              title: "close (Esc)" }, "\u2715 Close")),
          h("div", { className: "mc-ethos-body" },
            h("p", { className: "mc-ethos-lede" },
              "This plugin is named after Discovery One, the ship HAL 9000 runs. "
              + "A ship\u2019s instrument panel does not flatter its crew. These are the "
              + "rules this project keeps \u2014 each one exists because violating it "
              + "would have made the numbers lie."),
            ETHOS_SECTIONS.map(function (sec, i) {
              return h("div", { className: "mc-ethos-sec", key: i },
                h("div", { className: "mc-ethos-st" }, (i + 1) + ". " + sec.t),
                h("div", { className: "mc-ethos-sb" }, sec.b));
            }),
            h("p", { className: "mc-ethos-foot" },
              "The full text lives in ETHOS.md next to the source \u2014 every film "
              + "quotation in it verified against the published screenplay.")))) : null);
  }
// --- end vendored MissionControl ---

function DiscoveryPage() {
  return jsx('div', {
    className: 'd1-page',
    children: [
      jsx('style', { children: D1_CSS }),
      jsx(MissionControl, {})
    ]
  })
}

// Live feed store: the /events socket accelerator writes here; the chip
// listens and renders immediately. Polling stays the floor - if the socket
// never arrives, the chip behaves exactly as before.
var D1_LIVE = { open: null }
function d1SetLive(n) {
  D1_LIVE.open = n
  try { window.dispatchEvent(new Event('d1-live')) } catch (e) {}
}

function StatusChip() {
  const [open, setOpen] = React.useState(null)
  const [fails, setFails] = React.useState(0)
  const [err, setErr] = React.useState('')
  React.useEffect(() => {
    let alive = true
    const apply = (d) => {
      if (!alive || !d) return
      setOpen((d.profiles || []).reduce((a, p) => a + ((p.counts && p.counts.open) || 0), 0))
      setFails(0); setErr('')
    }
    const tick = () => {
      d1FetchJSON('/api/plugins/' + ID + '/overview')
        .then(apply)
        .catch((e) => {
          if (!alive) return
          setFails((f) => f + 1)
          setErr(String((e && e.message) || e))
        })
    }
    tick()
    const iv = setInterval(tick, 300000)
    return () => { alive = false; clearInterval(iv) }
  }, [])
  React.useEffect(() => {
    const on = () => { if (D1_LIVE.open != null) { setOpen(D1_LIVE.open); setFails(0); setErr('') } }
    window.addEventListener('d1-live', on)
    return () => window.removeEventListener('d1-live', on)
  }, [])
  const degraded = fails >= 3
  return jsx('button', {
    type: 'button',
    className: 'px-1.5 text-[0.6875rem]',
    style: { color: degraded ? 'var(--color-warning,#ffd479)' : 'var(--ui-text-secondary)' },
    title: degraded ? ('Discovery One — feed degraded: ' + err) : 'Discovery One — MissionControl',
    onClick: () => host.navigate('/discovery-one'),
    children: degraded ? '◉ D1 ⚠' : (open == null ? '◉ D1 …' : ('◉ D1 ' + (open > 0 ? open + ' open' : 'quiet')))
  })
}

export default {
  id: ID,
  name: 'Discovery One',
  description:
    'Fleet observability mission control: fleet/profile/session/timeline/metrics views, spark ranges, density controls. Read-only.',
  register(ctx) {
    D1REST = (ctx && typeof ctx.rest === 'function') ? ctx.rest.bind(ctx) : null
    try {
      if (ctx && typeof ctx.socket === 'function') {
        ctx.socket('/events', (msg) => {
          try { if (msg && typeof msg.open === 'number') d1SetLive(msg.open) } catch (e) {}
        })
      }
    } catch (e) { /* accelerator only; polling floor unaffected */ }
    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        data: { path: '/discovery-one' },
        render: () => jsx(DiscoveryPage, {})
      },
      {
        id: 'nav',
        area: SIDEBAR_NAV_AREA,
        order: 60,
        data: { path: '/discovery-one', label: 'Discovery One', codicon: 'graph' }
      },
      {
        id: 'chip',
        area: STATUSBAR_AREAS.right,
        order: 140,
        render: () => jsx(StatusChip, {})
      }
    ])
  }
}
