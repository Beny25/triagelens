# TriageLens — Codegeist 2026 notes

## Competition facts (verified 2026-11-14 from the official Devpost rules)

- **Event:** Atlassian Codegeist 2026 — "Build with context. Ship with confidence."
- **Site:** https://codegeist2026.devpost.com (rules: /rules)
- **Prize pool:** **$120,000 cash**, 33 paid places.
  - 3 categories × (1st $15,000 / 2nd $8,000 / 3rd $5,000) = $84,000.
  - 24 bonus prizes × $1,500 = $36,000 (6 each: Best Rovo Agents, Best app
    with Atlassian MCP, Best Teamwork Graph integration, Best Marketplace
    published app). One submission can win at most one grand prize + one bonus.
- **Dates:** Registration + submissions **27 Oct 2026 09:00 PT – 22 Dec 2026
  12:00 PT** (deadline = **23 Dec 2026 03:00 WIB**). Judging 5 Jan–3 Feb 2027.
  Winners ~15 Feb 2027.
- **Categories:** Apps for Software Teams / Apps for Business Teams / Apps
  for Specialized Industries.
- **Requirement:** build an app on **Atlassian Forge** integrating ≥1 Atlassian
  product/capability (Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo).
- **Submission:** demo video **< 5 min, public on YouTube** + **installation
  link** (Forge "start sharing your app") + text description + how it meets
  the technology requirement + category/bonus selection + setup instructions.
  All materials in English. Multiple submissions allowed (each unique).
- **Judging:** technical implementation 20%, design 20%, potential impact
  20%, originality 20%, presentation 20%.
- **Eligibility:** age of majority; individuals or teams. Excluded: Brazil,
  Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan,
  Myanmar + OFAC. **Indonesia is NOT excluded.**
- **Competition:** 2,345 registered participants (9 Nov 2026). Notable
  existing entries in the same area: GhostGeist (PR reconciliation),
  Bug-Class Memory (bug-class triage), ChronosMCP (release blast radius).
- **Free to enter.** Needs a free Devpost account + a free Atlassian Cloud
  Developer License to access Forge.

## Entry chosen: TriageLens (Jira backlog hygiene copilot)

- **Category:** Apps for Software Teams.
- **Bonus targets:** Best app with Atlassian MCP (`rovo:mcp`) + Best Agents
  (`rovo:agent`).
- **What it does:** reads a Jira project and reports ghost-done issues (work
  shipped, ticket still open), stale issues (no update in 30+ days, ranked
  riskiest first) and orphans (no owner/description/links), plus a 0–100
  backlog health score (A–F) and top actions.
- **Why this one:**
  - Strongest fit for my skills: TypeScript/Node, MCP servers, data +
    dashboards. No UI-polish marathon, no ML training, no GPU.
  - Differentiated from existing entries (bug-class memory, PR
    reconciliation, blast radius) — backlog hygiene is a different everyday pain.
  - Honest scope: **Jira-only**. A Forge manifest cannot mix Bitbucket
    workspace scopes with Jira site scopes, so the code side is reached
    through MCP, not a second product scope.
- **Killer features:** (1) Ghost-done detector with three independent signals
  (released fixVersion / Done parent / Done link + 30d silence). (2) Stale
  radar ranked by days-quiet × priority weight. (3) One shared engine behind
  the dashboard, the Rovo agent and the MCP tools — identical behaviour
  everywhere. (4) `skill.md` so any third-party agent can run the triage loop.

## What is built (verified 2026-11-14, all on this VM)

- **Engine** `src/engine/` (TypeScript, pure functions, no Atlassian dep):
  `ghostDone`, `staleIssues`, `orphans`, `healthScore`, `triageProject`.
  **Tests: 7/7 pass** (`npm test`). Mock project WEB: 12 open / 2 done,
  3 ghost-done, 7 stale, 2 orphans, health **73/100 (grade C)**.
- **Standalone MCP server** `src/mcp/server.ts` (stdio, @modelcontextprotocol/sdk):
  tools `triage_project`, `ghost_done`, `stale_issues`, `backlog_health`.
  **Verified end-to-end over the real MCP protocol** (`scripts/mcp-smoke.mjs`).
  Reads live Jira Cloud when `JIRA_BASE_URL` + `JIRA_EMAIL` + `JIRA_API_TOKEN`
  are set, else demo project WEB (`src/mcp/jiraClient.ts`).
- **Demo** `npm run demo` prints the report and writes `out/report.json`;
  `scripts/build-dashboard.mjs` renders `dashboard/index.html` (static demo
  dashboard: score, 5 stat cards, 3 findings tables, top actions).
- **Forge app** `forge-app/` (complete, offline-validated):
  `manifest.yml` (jira:projectPage, jira:issuePanel, rovo:agent, rovo:mcp,
  3 actions, 2 functions; runtime nodejs24.x; scopes read/write:jira-work),
  `src/index.js` (resolver), `src/actions.js` (Rovo/MCP action handlers),
  `src/jira.js` (Forge Jira fetch + mapper), `src/frontend/index.jsx` (UI Kit
  dashboard), `src/engine/triage.js` (compiled engine, same code as tested),
  `skill.md` (agent skill file). YAML parses; module keys match; all JS files
  parse (`node --check`). Forge CLI 15.1.0 installed (see environment notes).
- **Docs:** `README.md` (this repo), `forge-app/skill.md`.

## What is NOT done yet (still planned)

- `forge lint` / `forge deploy` / `forge install` on a real Atlassian site
  (blocked — needs an Atlassian account, see below).
- Installation link for the judges (comes from `forge install` + sharing).
- Demo video (< 5 min, YouTube, public) — script/storyboard not written yet.
- Devpost submission (form + category/bonus selection + description).
- Rovo agent live test (needs a Rovo-enabled site; Rovo is paid-only, a
  Standard/Premium trial includes it).

## Blockers — need Vanilla (a human) — DO NOT create accounts in his name

1. **Atlassian account + free Cloud Developer License + developer site.**
   Needed for `forge register` (assigns `app.id` — currently a placeholder in
   `manifest.yml`), `forge deploy`, `forge install`, live testing, and the
   judges' installation link. Sign up at developer.atlassian.com/cloud (free).
   A Standard/Premium **trial** site is the way to get Rovo for the
   `rovo:agent` / `rovo:mcp` live test.
2. **Devpost account** — to register for the hackathon and submit
   (codegeist2026.devpost.com, free).
3. **YouTube account** — to upload the < 5 min public demo video.
4. **Decision:** none pending on the build itself. The entry is chosen and the
   prototype is working; the remaining steps are the three accounts above +
   the video + the Devpost form.

## Environment notes (VM quirks, for future sessions)

- Node v24.22.1 (Forge CLI 15 needs Node 22.23.4+ or 24.x — OK).
- `npm install -g @forge/cli` **fails** out of the box: its postinstall runs
  an analytics setup that `chown`s a config file, and this sandbox blocks
  `chown` even as root (EPERM). Workaround that works:
  `npm install -g @forge/cli --ignore-scripts`, then pre-seed
  `~/.config/@forge/cli-nodejs/config.json` with `{"machineId":"…"}`, then
  patch `/usr/lib/node_modules/@forge/cli/node_modules/atomically/dist/utils/fs_handlers.js`
  so `isChangeErrorOk` returns true for EPERM unconditionally (the stock code
  only forgives EPERM for non-root users, but this sandbox blocks chown for
  root too). Run forge with `FORGE_DISABLE_ANALYTICS=1 FORGE_NON_INTERACTIVE=on`
  to skip the interactive analytics-consent prompt.
- `@forge/ui` latest is **1.11.4** (not 2.x); `@forge/resolver` latest is
  **2.0.2**; `@forge/api` latest is **8.5.0**. `forge-app/package.json` uses
  those.
- `forge lint` **requires login** ("Not logged in") — it cannot run offline.
  Manifest + handlers were validated offline instead (YAML parse, key
  cross-check, `node --check`).

## Timeline

- 2026-11-14: researched rules + Forge/Rovo-MCP docs; chose TriageLens;
  built engine + tests (7/7), MCP server (smoke-tested), demo + dashboard,
  Forge app scaffold (offline-validated). Remaining: Atlassian/Devpost/YouTube
  accounts (Vanilla) → deploy/install → video → submit. Deadline 22 Dec 2026.
