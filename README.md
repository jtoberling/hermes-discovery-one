# Dashboard Plugin Lab

Hermes web dashboard plugin: a futo session-ek memorialemezese.

- Cél: `~/.hermes/plugins/<name>/dashboard/` plugin (manifest.json + entry JS + plugin_api.py)
- Adatforrás: session store (`state.db` FTS5) + sessions/*.jsonl
- Koordináció: Matrix room "HAL Dashboard Plugin Lab"

## Status (2026-11-15)

- plugin telepítve: ~/.hermes/plugins/mission-control/ (forrás: ./plugin/, install: ./install.sh)
- engedélyezés: plugins.enabled += mission-control (consent-kapunál szükséges, GHSA-mcfc-hp25-cjv7)
- routesok tesztelve (TestClient): health/overview/sessions/messages, SQL-iparos -u, path traversal 404
- venv: hermes-dashboard.service (user unit) ujrainditasa kell api-mountolashoz
