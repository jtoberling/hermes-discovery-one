/**
 * hermes-discovery-one — Desktop Plugin SDK edition (v0.10.0)
 *
 * Fleet-megfigyelő a Hermes Desktop workspace-ban / gateway Webappban:
 * sidebar nav + teljes oldal (profile kártyák, token-sumok, 24h sparkline)
 * + status bar chip. Read-only: a meglévő dashboard/plugin_api.py backendet
 * használja ctx.rest-en keresztül (/api/plugins/hermes-discovery-one/*).
 *
 * Contract: single ESM file, default-export HermesPlugin, no build step.
 * Reference: apps/desktop/src/plugins/radio/plugin.js (bundled example),
 * apps/docs/content/en/developer-guide/desktop-plugin-sdk.md.
 */
import { ROUTES_AREA, SIDEBAR_NAV_AREA, STATUSBAR_AREAS, host, useQuery } from '@hermes/plugin-sdk'
import { jsx } from 'react/jsx-runtime'

const ID = 'hermes-discovery-one'
const REFRESH_MS = 60_000

// Set once in register(ctx); every component reads it through rest().
let _rest = null
async function rest(path) {
  if (!_rest) throw new Error('plugin not registered yet')
  return _rest(path) // -> parsed JSON from /api/plugins/<id>/<path>, host-authed
}

// ---------- small formatters (no deps) ----------

function fmtNum(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  if (Math.abs(v) >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2) + 'B'
  if (Math.abs(v) >= 1_000_000) return (v / 1_000_000).toFixed(2) + 'M'
  if (Math.abs(v) >= 1_000) return (v / 1_000).toFixed(1) + 'k'
  return String(v)
}

function fmtAgo(epochSec) {
  if (!epochSec) return 'soha'
  const s = Math.max(0, Math.floor(Date.now() / 1000) - Number(epochSec))
  if (s < 60) return s + 's'
  if (s < 3600) return Math.floor(s / 60) + 'p'
  if (s < 86400) return Math.floor(s / 3600) + 'ó'
  return Math.floor(s / 86400) + 'n'
}

// ---------- sub-components ----------

function Sparkline({ buckets }) {
  if (!Array.isArray(buckets) || buckets.length === 0) {
    return jsx('div', { className: 'text-xs opacity-60', children: 'nincs adat az ablakban' })
  }
  const max = Math.max(1, ...buckets.map((b) => Number(b.tok) || 0))
  return jsx('div', {
    className: 'flex h-10 items-end gap-px',
    'aria-label': 'activity sparkline',
    children: buckets.map((b, i) => {
      const h = Math.round(((Number(b.tok) || 0) / max) * 100)
      return jsx('div', {
        key: String(i),
        title: `${fmtNum(b.tok)} tok`,
        style: {
          width: '100%',
          minWidth: 2,
          height: `${Math.max(h, 2)}%`,
          background: 'var(--ui-accent)',
          opacity: 0.35 + 0.65 * (h / 100),
          borderRadius: '1px'
        }
      })
    })
  })
}

function ProfileCard({ p, spark }) {
  const c = p.counts || {}
  return jsx('div', {
    className: 'rounded-lg border p-3 flex flex-col gap-2',
    style: { borderColor: 'var(--ui-border-primary)', background: 'var(--ui-bg-secondary)' },
    children: [
      jsx('div', {
        className: 'flex items-center justify-between gap-2',
        children: [
          jsx('span', {
            className: 'font-medium text-sm truncate',
            children: p.name + (p.is_default ? ' (default)' : '')
          }),
          jsx('span', {
            className: 'text-xs px-1.5 py-0.5 rounded',
            style: { background: 'var(--ui-bg-tertiary)', opacity: p.has_db ? 1 : 0.55 },
            children: p.has_db ? (c.open > 0 ? `${c.open} nyitott` : 'zárt') : 'nincs DB'
          })
        ]
      }),
      jsx('div', {
        className: 'grid grid-cols-2 gap-x-3 gap-y-1 text-xs',
        children: [
          ['session', fmtNum(c.sessions)],
          ['üzenet', fmtNum(c.messages)],
          ['in tok', fmtNum(c.in_tok)],
          ['out tok', fmtNum(c.out_tok)]
        ].map(([label, val]) =>
          jsx('div', {
            key: label,
            className: 'flex justify-between',
            children: [
              jsx('span', { className: 'opacity-60', children: label }),
              jsx('span', { className: 'font-mono', children: val })
            ]
          })
        )
      }),
      jsx('div', { className: 'text-xs opacity-70', children: 'utolsó aktivitás: ' + fmtAgo(p.last_active) }),
      jsx(Sparkline, { buckets: spark && spark.buckets })
    ]
  })
}

function FleetPage() {
  const overview = useQuery({
    queryKey: [ID, 'overview'],
    queryFn: () => rest('/overview'),
    refetchInterval: REFRESH_MS
  })
  const sparkQ = useQuery({
    queryKey: [ID, 'spark-24h'],
    queryFn: () => rest('/fleet/spark?minutes=1440&points=24'),
    refetchInterval: REFRESH_MS
  })

  const data = overview.data
  const sparkData = sparkQ.data
  const profiles = (data && data.profiles) || []

  let sessions = 0, messages = 0, tin = 0, tout = 0
  for (const p of profiles) {
    const c = p.counts || {}
    sessions += Number(c.sessions) || 0
    messages += Number(c.messages) || 0
    tin += Number(c.in_tok) || 0
    tout += Number(c.out_tok) || 0
  }

  if (overview.error) {
    return jsx('div', {
      className: 'p-4 text-sm',
      style: { color: 'var(--ui-danger-fg, #e05c5c)' },
      children: 'backend hiba: ' + String(overview.error.message || overview.error)
    })
  }

  return jsx('div', {
    className: 'flex h-full flex-col gap-3 p-4 overflow-auto',
    children: [
      jsx('div', {
        className: 'flex items-baseline justify-between gap-3 flex-wrap',
        children: [
          jsx('h1', { className: 'text-base font-semibold', children: 'Discovery One — fleet áttekintés' }),
          jsx('span', {
            className: 'text-xs opacity-60',
            children: data
              ? `v${data.version} · ${fmtNum(sessions)} session · ${fmtNum(messages)} üzenet · ↓${fmtNum(tin)} ↑${fmtNum(tout)} tok`
              : 'betöltés…'
          })
        ]
      }),
      !data && !overview.error && jsx('div', { className: 'text-sm opacity-60', children: 'fleet állapot lekérése…' }),
      data && profiles.length === 0 && jsx('div', { className: 'text-sm opacity-60', children: 'nem találtam profile-okat (state.db).' }),
      jsx('div', {
        className: 'grid gap-3',
        style: { gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' },
        children: profiles.map((p) =>
          jsx(ProfileCard, {
            p,
            spark: sparkData && sparkData.profiles ? sparkData.profiles[p.name] : null
          })
        )
      }),
      sparkData && jsx('div', {
        className: 'text-[10px] opacity-50',
        children: sparkData.all_time
          ? 'sparkline: lifetime'
          : `sparkline: utolsó ${Math.round((sparkData.minutes || 0) / 60)} óra · ${sparkData.bucket_s || 3600}s bucket · tokirány ≈ becslés (~4 char/tok)`
      })
    ]
  })
}

function StatusChip() {
  const overview = useQuery({
    queryKey: [ID, 'overview', 'chip'],
    queryFn: () => rest('/overview'),
    refetchInterval: REFRESH_MS * 5
  })
  const profiles = (overview.data && overview.data.profiles) || []
  const open = profiles.reduce((acc, p) => acc + ((p.counts && p.counts.open) || 0), 0)
  return jsx('button', {
    type: 'button',
    className: 'px-1.5 text-[0.6875rem]',
    style: { color: 'var(--ui-text-secondary)' },
    title: 'Discovery One — fleet áttekintés',
    onClick: () => host.navigate('/discovery-one'),
    children: `◉ D1 ${open > 0 ? open + ' nyitott' : 'nyugodta'}`
  })
}

// ---------- plugin contract ----------

export default {
  id: ID,
  name: 'Discovery One',
  description:
    'Hierarchical fleet observability: profile sessions, token flow, activity sparklines. Read-only.',
  register(ctx) {
    // Scoped REST door — every call lands on /api/plugins/hermes-discovery-one/*.
    _rest = (path) => ctx.rest(path)

    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        data: { path: '/discovery-one' },
        render: () => jsx(FleetPage, {})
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
