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
    if (!ts) return "soha";
    if (SDK.utils && SDK.utils.timeAgo) { try { return SDK.utils.timeAgo(ts); } catch (e) {} }
    var d = Date.now() / 1000 - ts;
    if (d < 60) return Math.floor(d) + " mp";
    if (d < 3600) return Math.floor(d / 60) + " perce";
    if (d < 86400) return Math.floor(d / 3600) + " órája";
    return Math.floor(d / 86400) + " napja";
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
  function ErrBox(props) { return h("div", { className: "mc-empty" }, "Hiba: " + props.err); }
  function Loader() { return h("div", { className: "mc-empty" }, "Bet\u00f6lt\u00e9s\u2026"); }

  // ── L0 fleet ──────────────────────────────────────────────────────────
  function FleetView(props) {
    var s = useAsync(BASE + "/overview", 30000);
    if (s.loading) return h(Loader);
    if (s.err) return h(ErrBox, { err: s.err });
    return h("div", { className: "mc-grid" }, s.data.profiles.map(function (p) {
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
          p.is_default ? Chip("gy\u00f6k\u00e9r", "", "root") : null),
        h("div", { className: "mc-tiles" },
          Tile(ago(p.last_active), "utols\u00f3 aktivit\u00e1s"),
          Tile(String(p.counts.sessions), "session"),
          Tile(tok(p.counts.in_tok) + "/" + tok(p.counts.out_tok), "token be/ki")));
    }));
  }
  function Tile(num, lbl) {
    return h("div", { className: "mc-tile" },
      h("div", { className: "mc-num" }, num), h("div", { className: "mc-lbl" }, lbl));
  }

  // ── L1 profile ────────────────────────────────────────────────────────
  function ProfileView(props) {
    var p = props.params;
    var url = BASE + "/profiles/" + encodeURIComponent(props.profile)
      + "/sessions?w=" + p.w + "&u=" + encodeURIComponent(p.u) + "&limit=50";
    var s = useAsync(url, 30000);
    var q = useState(p.u), localQ = q[0], setLocalQ = q[1];
    useEffect(function () { setLocalQ(p.u); }, [p.u]);
    useEffect(function () {
      if (localQ === p.u) return;
      var t = setTimeout(function () { props.onParams({ u: localQ }); }, 300);
      return function () { clearTimeout(t); };
    }, [localQ]);

    return h("div", null,
      Toolbar(props, true),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) :
        (!s.data.sessions.length
          ? h("div", { className: "mc-empty" }, "Nincs tal\u00e1lat az ablakban/sz\u0171r\u0151ben.")
          : h("div", null, s.data.sessions.map(function (sm) {
              return h("div", { key: sm.id, className: "mc-sessrow",
                onClick: function () { props.onOpen(sm, s.data.sessions); } },
                h("div", null,
                  h("div", { className: "mc-stitle" },
                    ((sm.peer ? sm.peer + ": " : "") + (sm.title || "(c\u00edmtelen \u00b7 " + sm.id.slice(0, 12) + "\u2026)")).slice(0, 90)),
                  h("div", { className: "mc-meta" },
                    [sm.src, sm.model, ago(sm.last)].filter(Boolean).join(" \u00b7 "))),
                h("div", { className: "mc-snums" },
                  sm.msgs + " \u00fczg \u00b7 " + sm.tools + " tool \u00b7 "
                  + tok(sm.in_tok) + "\u25b8" + tok(sm.out_tok) + "\u25c2 tok"));
            }))));
  }
  function Toolbar(props, withUser) {
    var p = props.params;
    return h("div", { className: "mc-toolbar" },
      Seg(WINDOWS, p.w, function (v) { props.onParams({ w: v }); }),
      h("span", { className: "mc-toggle-lbl" }, "\u00dczenetek:"),
      Seg([["csak az ablakban", "window"], ["teljes t\u00f6rt\u00e9net", "session"]],
        p.scope, function (v) { props.onParams({ scope: v }); }),
      withUser ? h("input", { className: "mc-search", placeholder: "sz\u0171r\u0151: peer, c\u00edm, user\u2026",
        value: props.localQ !== undefined ? props.localQ : p.u,
        onChange: function (e) { props.setLocalQ && props.setLocalQ(e.target.value); } }) : null);
  }

  // ── L2 session timeline ───────────────────────────────────────────────
  function SessionView(props) {
    var p = props.params;
    var url = BASE + "/sessions/" + encodeURIComponent(props.session.id)
      + "/messages?profile=" + encodeURIComponent(props.profile)
      + "&w=" + p.w + "&scope=" + p.scope + "&limit=300";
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
        h("span", { className: "mc-toggle-lbl" }, "\u00dczenetek:"),
        Seg([["csak az ablakban", "window"], ["teljes t\u00f6rt\u00e9net", "session"]],
          p.scope, function (v) { props.onParams({ scope: v }); }),
        h("button", { className: "mc-navbtn", disabled: idx <= 0,
          onClick: function () { nav(-1); } }, "\u2190 el\u0151z\u0151"),
        h("button", { className: "mc-navbtn", disabled: idx < 0 || idx >= sibs.length - 1,
          onClick: function () { nav(1); } }, "k\u00f6vetkez\u0151 \u2192")),
      s.loading ? h(Loader) : s.err ? h(ErrBox, { err: s.err }) : h("div", null,
        h("div", { className: "mc-timeline" }, s.data.messages.map(function (m) {
          var roleLbl = m.role === "tool" && m.tool_name ? m.tool_name : m.role;
          var isOpen = !!expanded[m.id];
          var long = (m.content || "").length > 220;
          return h("div", { key: m.id, className: "mc-trow" },
            h("span", { className: "mc-tt" }, hhmmss(m.ts)),
            h("span", { className: "mc-role " + m.role }, roleLbl),
            h("div", null,
              (m.tools || []).map(function (tn, i) {
                return h("span", { key: i, className: "mc-toolchip" }, "\u2192 " + tn);
              }),
              m.content || m.tools && m.tools.length ? null : h("span", { className: "mc-body" }, "(empty)"),
              m.content ? h("div", {
                className: "mc-body pre" + (long && !isOpen ? " clamped" : ""),
                onClick: long ? function () {
                  var n = Object.assign({}, expanded); n[m.id] = !n[m.id]; setExpanded(n);
                } : null
              }, m.content + (m.truncated ? " \u2026[v\u00e1gva]" : "")) : null));
        })),
        h("div", { className: "mc-footer" },
          s.data.counters.shown + " \u00fczenet ki\u00edrva",
          s.data.scope === "window" && s.data.window_min
            ? " \u00b7 ablak: " + s.data.window_min + " perc" : " \u00b7 teljes t\u00f6rt\u00e9net",
          s.data.counters.meta_hidden
            ? " \u00b7 " + s.data.counters.meta_hidden + " bels\u0151 meta sor kihagyva (sz\u00e1molva, nem jelenik meg)" : "")));
  }

  // ── root ──────────────────────────────────────────────────────────────
  function MissionControl() {
    var v = useState({ level: "fleet" }), view = v[0], setView = v[1];
    var pm = useState({ w: 1440, scope: "window", u: "" }), params = pm[0], setParams = pm[1];
    var onParams = function (patch) { setParams(Object.assign({}, params, patch)); };

    var crumbs = [{ label: "\u25fc Flotta", onClick: function () { setView({ level: "fleet" }); } }];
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
      body = h(FleetView, { onOpen: function (name) {
        setView({ level: "profile", profile: name }); } });
    } else if (view.level === "profile") {
      body = h(ProfileView, {
        profile: view.profile, params: params,
        onParams: onParams,
        onOpen: function (sm, list) { setView({ level: "session", profile: view.profile, session: sm, sessions: list || [] }); } });
    } else {
      body = h(SessionView, {
        profile: view.profile, session: view.session, sessions: view.sessions || [],
        params: params, onParams: onParams,
        onOpen: function (sm) { setView({ level: "session", profile: view.profile, session: sm, sessions: view.sessions || [] }); } });
    }
    return h("div", { className: "mc-root" },
      h("div", { className: "mc-titlebar" },
        h("span", { className: "mc-title" }, "Mission Control"),
        h("span", { className: "mc-sub" }, "profilok \u2192 session-ek \u2192 id\u0151vonal \u00b7 30 mp-onk\u00e9nt friss\u00fcl")),
      h(Crumbs, { items: crumbs }), body);
  }

  window.__HERMES_PLUGINS__.register("mission-control", MissionControl);
})();
