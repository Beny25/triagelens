# TriageLens — Agent Skill

Use TriageLens from any MCP-capable coding agent (Claude Desktop, Cursor,
Rovo, …) to clean up a Jira backlog. TriageLens is a Forge app; its tools are
exposed over Atlassian's managed MCP server (`rovo:mcp` module), and the same
engine powers its Jira project page, its issue panel and its Rovo agent.

## Install (MCP client)

Point your MCP client at the Atlassian Rovo MCP server and enable the
**TriageLens MCP** server for the site where the TriageLens Forge app is
installed. (In Atlassian Administration, external MCP exposure must be
enabled for the app.) No API token is needed in the client — the Forge app
reads Jira with its own `read:jira-work` scope.

For a local / standalone run without a Forge site, use the TriageLens MCP
server in this repo instead (`npm run mcp`); it reads Jira Cloud with
`JIRA_BASE_URL`, `JIRA_EMAIL` and `JIRA_API_TOKEN`, or falls back to the demo
project `WEB`.

## Tools

| Tool | What it does | Arguments |
| --- | --- | --- |
| `triage_project` | Full report: ghost-done, stale, orphans + 0-100 health score | `projectKey`, `staleDays` (default 30) |
| `ghost_done` | Open issues whose work already shipped | `projectKey` |
| `stale_issues` | Open issues with no update in N days, riskiest first | `projectKey`, `staleDays` (default 30), `limit` (default 20) |
| `backlog_health` | 0-100 health score, A-F grade, penalty breakdown | `projectKey`, `staleDays` (default 30) |

## The triage loop (use this)

1. Call `backlog_health` for the project. Report the score and grade first.
2. Call `triage_project` for the full findings.
3. Present, in order: **ghost-done first** (close them — the work shipped),
   then the **riskiest stale issues** (top of the list), then **orphans**
   (give them an owner or delete them).
4. Never invent issue keys, dates or numbers. Only report what the tools
   returned. If a tool returns no findings, say the backlog is clean.
5. When asked to act (close / comment / assign), confirm the exact issue
   keys with the user first — TriageLens is read-only by default; writes go
   through the user.

## How the findings are defined

- **Ghost-done** — an open issue whose work already shipped: its fixVersion
  was released, its parent issue is Done, or it is linked to a Done issue
  and untouched for 30+ days.
- **Stale** — an open issue with no update in `staleDays` or more, ranked by
  days-quiet × priority weight (Highest 5 … Lowest 1).
- **Orphan** — an open issue with no assignee, no description and no links.
- **Health score** — starts at 100; −2 per ghost-done (cap −20), −1 per
  stale issue (cap −25), −2 per orphan (cap −20), −10 more when over 30% of
  the open backlog is problematic. Grades: A ≥90, B ≥75, C ≥60, D ≥40, F <40.

## Source

Engine: `src/engine/triage.ts` (TypeScript, tested — `npm test`).
Forge app: `forge-app/` (`manifest.yml`, `src/`, this file).
Standalone MCP server: `src/mcp/server.ts` (`npm run mcp`).
