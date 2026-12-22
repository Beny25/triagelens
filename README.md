# TriageLens — Jira backlog hygiene copilot

**Atlassian Codegeist 2026** · Category: **Apps for Software Teams** ·
Bonus prizes: **Best app with Atlassian MCP** + **Best Agents (Rovo)**

**Status: Submitted** — [Devpost project page](https://devpost.com/software/triagelens-backlog-health-copilot)

**Demo video:** [TriageLens — Backlog Health Copilot | Live demo in Jira Cloud](https://youtu.be/sqjc6OhIK6k)
— live screen recording of the Forge app running inside Jira Cloud
(backlog health score 78/100, grade B, 3 ghost-done, 3 orphans flagged).

TriageLens finds the tickets your team forgot to close. It reads a Jira
project and reports three things nobody checks by hand:

1. **Ghost-done** — issues still open even though the work shipped (the
   fixVersion was released, the parent issue is Done, or the issue is linked
   to a Done issue and untouched for 30+ days).
2. **Stale** — open issues with no update in N days (default 30), ranked
   riskiest first by days-quiet × priority.
3. **Orphans** — open issues with no assignee, no description and no links.

It rolls those into a **0–100 backlog health score** (A–F grade) and a short
list of top actions, so the daily stand-up starts with "close these 3, nudge
those 2" instead of a 400-row backlog.

## One engine, three surfaces

The same pure-TypeScript engine (`src/engine/`) backs everything, so the
dashboard, the Rovo agent and the MCP tools always agree:

| Surface | Where | What |
| --- | --- | --- |
| Forge app | `forge-app/` | Jira project page (UI Kit dashboard) + issue panel + `rovo:agent` + `rovo:mcp` |
| MCP server | `src/mcp/server.ts` | Standalone MCP server (stdio): `triage_project`, `ghost_done`, `stale_issues`, `backlog_health` |
| Agent skill | `forge-app/skill.md` | Skill file for Claude Desktop / Cursor / Rovo, with the triage loop |

## Quick start (no Atlassian account needed)

```bash
npm install
npm test          # 7 engine tests, mock project WEB
npm run demo      # human-readable triage report + out/report.json
node scripts/build-dashboard.mjs   # dashboard/index.html (static demo)
npm run mcp       # MCP server on stdio (demo project WEB; set
                  # JIRA_BASE_URL + JIRA_EMAIL + JIRA_API_TOKEN for live Jira)
node scripts/mcp-smoke.mjs        # MCP protocol smoke test
```

## Forge app (needs an Atlassian account)

```bash
cd forge-app
npm install
forge register    # assigns app.id (edit manifest.yml)
forge deploy
forge install     # install on a developer site
```

`forge lint` / `forge deploy` / `forge install` need an Atlassian account and
a free Cloud Developer License — see `NOTES.md` (blockers). The manifest and
all handlers are written and offline-validated (YAML parses, module keys
match, all JS files parse).

## Why this entry

- **Fits the theme** ("turn connected context into powerful apps"): it turns
  Jira's own links, versions and activity into a decision the team can act
  on in one minute.
- **Fits my strengths**: TypeScript/Node, MCP servers, data + dashboards.
  No UI polish marathon, no ML training, no GPU.
- **Differentiated**: existing Codegeist entries do bug-class memory and
  PR reconciliation; TriageLens does backlog hygiene (ghost-done / stale /
  orphan) — a different, everyday pain.
- **Honest scope**: Jira-only. A Forge manifest cannot mix Bitbucket
  workspace scopes with Jira site scopes, so the code side is reached
  through MCP instead of a second product scope.

## Repo layout

```
src/engine/        triage engine (types + rules + health score)
src/data/          mock Jira project WEB (demo data)
src/mcp/           standalone MCP server + Jira REST client
src/demo/          demo report generator
src/test/          engine tests (node:test)
scripts/           MCP smoke test, dashboard builder
forge-app/         the Forge app (manifest, resolvers, UI Kit, skill.md)
dashboard/         static demo dashboard (from out/report.json)
out/               generated demo report
NOTES.md           competition facts, decisions, blockers
```

## License

MIT.
