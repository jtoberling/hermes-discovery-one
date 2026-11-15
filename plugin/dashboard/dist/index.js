(function () {
  "use strict";
  var SDK = window.__HERMES_PLUGIN_SDK__;
  if (!SDK || !window.__HERMES_PLUGINS__) { return; }
  var R = SDK.React;
  var h = R.createElement;
  var useState = SDK.hooks.useState, useEffect = SDK.hooks.useEffect;
  var fetchJSON = SDK.fetchJSON;
  var BASE = "/api/plugins/mission-control";
  var WINDOWS = [["5m", 5], ["1h", 60], ["6h", 360], ["24h", 1440], ["All", 0]];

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
    return p(dt.getHours()) + ":" + p(dt.getMinutes()) + ":" + p(dt.getSeconds());
  }
  function tok(n) {
    n = n || 0;
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(0) + "k";
    return String(n);
  }
  function useAsync(url, ms) {
    var st = useState({ data: null, err: null, loading: true }), s = st[0], setS = st[1];
    useEffect(function () {
      var alive = true;
      setS({ data: null, err: null, loading: true });
      var go = function () {
        fetchJSON(url).then(function (d) { if (alive) setS({ data: d, err: null, loading: false }); })
          .catch(function (e) { if (alive) setS({ data: null, err: String(e.message || e), loading: false }); });
      };
      go();
      var iv = ms ? setInterval(go, ms) : null;
      return function () { alive = false; if (iv) clearInterval(iv); };
    }, [url]);
    return s;
  }

  // ── chrome ────────────────────────────────────────────────────────────
  function Crumbs(props) {
    var items = props.items || [];
    return h("div", { className: "mc-crumbs" },
      items.map(function (it, i) {
        return h(R.Fragment, { key: i },
          i > 0 ? h("span", { className: "mc-sep" }, "\u203a") : null,
          it.onClick
            ? h("button", { className: "mc-crumb", onClick: it.onClick }, it.label)
            : h("span", { className: "mc-crumb cur" }, it.label));
      }));
  }
  function Seg(options, value, onChange) {
    return h("div", { className: "mc-seg" }, options.map(function (o) {
      return h("button", { key: String(o[1]), className: value === o[1] ? "on" : "",
        onClick: function () { onChange(o[1]); } }, o[0]);
    }));
  }
  function Chip(text, kind, key) { return h("span", { className: "mc-chip " + (kind || ""), key: key }, text); }
  function ErrBox(props) { return h("div", { className: "mc-empty" }, "Error: " + props.err); }
  function Loader() { return h("div", { className: "mc-empty" }, "Loading\u2026"); }
  function RefreshBtn(props) {
    return h("button", { className: "mc-navbtn", onClick: props.onClick, title: "Reload now" },
      "\u27f3 Refresh");
  }

  // ── L0 fleet ──────────────────────────────────────────────────────────
  function FleetView(props) {
    var s = useAsync(BASE + "/overview?_r=" + props.nonce, 30000);
    return h("div", null,
      h("div", { className: "mc-toolbar" }, RefreshBtn({ onClick: props.onRefresh })),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) :
      h("div", { className: "mc-grid" }, s.data.profiles.map(function (p) {
        var dot = !p.has_db ? "unknown" : (p.gateway.state === "running" ? "ok" : "off");
        return h("div", { key: p.name, className: "mc-card",
          onClick: function () { props.onOpen(p.name); } },
          h("div", { className: "mc-row" },
            h("span", { className: "mc-pname" }, p.name),
            h("span", { className: "mc-dot " + dot }),
            h("span", { className: "mc-meta" }, p.gateway.state || "\u2014")),
          h("div", { className: "mc-chips" },
            Object.keys(p.gateway.platforms || {}).map(function (k) {
              var info = p.gateway.platforms[k];
              return Chip(k + "\u00b7" + (info.state || "?"),
                info.state === "connected" ? "ok" : (info.state === "error" || info.error ? "err" : ""), k);
            }),
            p.is_default ? Chip("root", "", "root") : null),
          h("div", { className: "mc-tiles" },
            Tile(ago(p.last_active), "last activity"),
            Tile(String(p.counts.sessions), "sessions"),
            Tile(tok(p.counts.in_tok) + "/" + tok(p.counts.out_tok), "tokens in/out")));
      })));
  }
  function Tile(num, lbl) {
    return h("div", { className: "mc-tile" },
      h("div", { className: "mc-num" }, num), h("div", { className: "mc-lbl" }, lbl));
  }

  // ── L1 profile ────────────────────────────────────────────────────────
  function ProfileView(props) {
    var p = props.params;
    var url = BASE + "/profiles/" + encodeURIComponent(props.profile)
      + "/sessions?w=" + p.w + "&u=" + encodeURIComponent(p.u) + "&limit=50&_r=" + props.nonce;
    var s = useAsync(url, 30000);
    var q = useState(p.u), localQ = q[0], setLocalQ = q[1];
    useEffect(function () { setLocalQ(p.u); }, [p.u]);
    useEffect(function () {
      if (localQ === p.u) return;
      var t = setTimeout(function () { props.onParams({ u: localQ }); }, 300);
      return function () { clearTimeout(t); };
    }, [localQ]);

    return h("div", null,
      h("div", { className: "mc-toolbar" },
        Seg(WINDOWS, p.w, function (v) { props.onParams({ w: v }); }),
        h("input", { className: "mc-search", placeholder: "filter: peer, title, user\u2026",
          value: localQ, onChange: function (e) { setLocalQ(e.target.value); } }),
        RefreshBtn({ onClick: props.onRefresh })),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) :
        (!s.data.sessions.length
          ? h("div", { className: "mc-empty" }, "No sessions in this window/filter.")
          : h("div", null, s.data.sessions.map(function (sm) {
              return h("div", { key: sm.id, className: "mc-sessrow",
                onClick: function () { props.onOpen(sm, s.data.sessions); } },
                h("div", null,
                  h("div", { className: "mc-stitle" },
                    ((sm.peer ? sm.peer + ": " : "") + (sm.title || "(untitled \u00b7 " + sm.id.slice(0, 12) + "\u2026)")).slice(0, 90)),
                  h("div", { className: "mc-meta" },
                    [sm.src, sm.model, ago(sm.last)].filter(Boolean).join(" \u00b7 "))),
                h("div", { className: "mc-snums" },
                  sm.msgs + " msg \u00b7 " + sm.tools + " tool \u00b7 "
                  + tok(sm.in_tok) + "\u25b8" + tok(sm.out_tok) + "\u25c2 tok"));
            }))));
  }

  // ── L2 session timeline ───────────────────────────────────────────────
  function SessionView(props) {
    var p = props.params;
    var url = BASE + "/sessions/" + encodeURIComponent(props.session.id)
      + "/messages?mc_profile=" + encodeURIComponent(props.profile)
      + "&w=" + p.w + "&scope=" + p.scope + "&limit=300&_r=" + props.nonce;
    var s = useAsync(url, 0);
    var exp = useState({}), expanded = exp[0], setExpanded = exp[1];
    var sibs = props.sessions || [];
    var idx = -1;
    for (var i = 0; i < sibs.length; i++) { if (sibs[i].id === props.session.id) { idx = i; break; } }
    var nav = function (delta) {
      var nxt = sibs[idx + delta];
      if (nxt) props.onOpen(nxt);
    };
    return h("div", null,
      h("div", { className: "mc-toolbar" },
        Seg(WINDOWS, p.w, function (v) { props.onParams({ w: v }); }),
        h("span", { className: "mc-toggle-lbl" }, "Messages:"),
        Seg([["window only", "window"], ["full history", "session"]],
          p.scope, function (v) { props.onParams({ scope: v }); }),
        h("button", { className: "mc-navbtn", disabled: idx <= 0,
          onClick: function () { nav(-1); } }, "\u2190 prev"),
        h("button", { className: "mc-navbtn", disabled: idx < 0 || idx >= sibs.length - 1,
          onClick: function () { nav(1); } }, "next \u2192"),
        RefreshBtn({ onClick: props.onRefresh })),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) : h("div", null,
        h("div", { className: "mc-timeline" }, s.data.messages.map(function (m) {
          var roleLbl = m.role === "tool" && m.tool_name ? m.tool_name : m.role;
          var isOpen = !!expanded[m.id];
          var argsOpen = !!expanded["a" + m.id];
          var long = (m.content || "").length > 220;
          var ta = m.tool_args || [];
          var metrics = [];
          if (m.gap_ms != null) metrics.push(m.gap_ms < 2000 ? "+" + m.gap_ms + "ms" : "+" + (m.gap_ms / 1000).toFixed(1) + "s");
          if (m.token_count) metrics.push(tok(m.token_count) + " tk");
          return h("div", { key: m.id, className: "mc-trow" },
            h("span", { className: "mc-tt" }, hhmmss(m.ts)),
            h("span", { className: "mc-role " + m.role }, roleLbl),
            h("div", null,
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
              (!m.content && !ta.length) ? h("span", { className: "mc-body" }, "(empty)") : null,
              m.content ? h("div", {
                className: "mc-body pre" + (long && !isOpen ? " clamped" : ""),
                onClick: long ? function () {
                  var n = Object.assign({}, expanded); n[m.id] = !n[m.id]; setExpanded(n);
                } : null
              }, m.content + (m.truncated ? " \u2026[truncated]" : "")) : null,
              metrics.length ? h("span", { className: "mc-metrics" }, metrics.join(" \u00b7 ")) : null));
        }).reverse()),
        h("div", { className: "mc-footer" },
          s.data.counters.shown + " messages shown",
          s.data.scope === "window" && s.data.window_min
            ? " \u00b7 window: " + s.data.window_min + " min" : " \u00b7 full history",
          s.data.counters.meta_hidden
            ? " \u00b7 " + s.data.counters.meta_hidden + " internal meta rows hidden (counted, not shown)" : "",
          " \u00b7 \u03a3 tok in/out/reasoning: " + tok(s.data.session.in_tok) + "/"
            + tok(s.data.session.out_tok) + "/" + tok(s.data.session.reas_tok))));
  }

  // ── root ──────────────────────────────────────────────────────────────
  function MissionControl() {
    var v = useState({ level: "fleet" }), view = v[0], setView = v[1];
    var pm = useState({ w: 1440, scope: "session", u: "" }), params = pm[0], setParams = pm[1];
    var nc = useState(0), nonce = nc[0], setNonce = nc[1];
    var onParams = function (patchObj) { setParams(Object.assign({}, params, patchObj)); };
    var onRefresh = function () { setNonce(nonce + 1); };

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
        onOpen: function (name) { setView({ level: "profile", profile: name }); } });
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
    return h("div", { className: "mc-root" },
      h("div", { className: "mc-titlebar" },
        h("span", { className: "mc-title" }, "Mission Control"),
        h("span", { className: "mc-sub" }, "profiles \u2192 sessions \u2192 timeline \u00b7 auto-refresh 30s")),
      h(Crumbs, { items: crumbs }), body);
  }

  window.__HERMES_PLUGINS__.register("mission-control", MissionControl);
})();
