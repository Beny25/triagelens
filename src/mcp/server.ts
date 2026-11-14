#!/usr/bin/env node
/**
 * TriageLens MCP server (stdio).
 *
 * Exposes the same triage engine the Forge app uses, so any MCP client
 * (Claude Desktop, Cursor, Rovo via the Forge rovo:mcp module, …) can ask
 * "what should we clean up in project X?".
 *
 * Data source:
 *   - If JIRA_BASE_URL + JIRA_EMAIL + JIRA_API_TOKEN are set, it reads the
 *     real Jira Cloud project via REST.
 *   - Otherwise it uses the built-in mock project "WEB" (demo mode).
 *
 * Tools:
 *   triage_project   — full report: ghost-done + stale + orphans + health score
 *   ghost_done       — issues that are still open even though the work shipped
 *   stale_issues     — open issues with no update in N days (default 30)
 *   backlog_health   — 0-100 health score + grade + breakdown
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { triageProject, ghostDone, staleIssues } from "../engine/triage.js";
import { MOCK_PROJECT_KEY, mockIssues } from "../data/mockProject.js";
import { fetchProjectIssues, jiraConfigFromEnv } from "./jiraClient.js";
import type { JiraIssue } from "../engine/types.js";

async function loadIssues(projectKey: string): Promise<{ issues: JiraIssue[]; source: string }> {
  const cfg = jiraConfigFromEnv();
  if (cfg) {
    const issues = await fetchProjectIssues(cfg, projectKey);
    return { issues, source: `Jira Cloud (${cfg.baseUrl})` };
  }
  if (projectKey !== MOCK_PROJECT_KEY) {
    throw new Error(
      `No Jira credentials configured (set JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN). ` +
        `Only the demo project "${MOCK_PROJECT_KEY}" is available.`,
    );
  }
  return { issues: mockIssues, source: "demo data (mock project WEB)" };
}

const server = new McpServer({
  name: "triagelens",
  version: "0.1.0",
});

const projectArg = z.string().min(1).describe("Jira project key, e.g. WEB");

server.tool(
  "triage_project",
  "Run the full backlog triage for a Jira project: ghost-done issues, stale issues, orphans and a 0-100 health score.",
  { projectKey: projectArg, staleDays: z.number().int().min(1).max(365).default(30).describe("Days without an update before an issue counts as stale.") },
  async ({ projectKey, staleDays }) => {
    const { issues, source } = await loadIssues(projectKey);
    const report = triageProject(projectKey, issues, { staleDays });
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ ...report, dataSource: source }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "ghost_done",
  "List open issues whose work already shipped (fixVersion released, parent Done, or linked to a Done issue with no recent activity).",
  { projectKey: projectArg },
  async ({ projectKey }) => {
    const { issues, source } = await loadIssues(projectKey);
    const found = ghostDone(issues);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ projectKey, dataSource: source, count: found.length, findings: found }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "stale_issues",
  "List open issues with no update in N days, ranked riskiest first (days-stale x priority).",
  {
    projectKey: projectArg,
    staleDays: z.number().int().min(1).max(365).default(30).describe("Days without an update before an issue counts as stale."),
    limit: z.number().int().min(1).max(100).default(20).describe("Max findings to return."),
  },
  async ({ projectKey, staleDays, limit }) => {
    const { issues, source } = await loadIssues(projectKey);
    const found = staleIssues(issues, staleDays).slice(0, limit);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ projectKey, dataSource: source, count: found.length, findings: found }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "backlog_health",
  "Compute the 0-100 backlog health score (with A-F grade and penalty breakdown) for a Jira project.",
  { projectKey: projectArg, staleDays: z.number().int().min(1).max(365).default(30) },
  async ({ projectKey, staleDays }) => {
    const { issues, source } = await loadIssues(projectKey);
    const report = triageProject(projectKey, issues, { staleDays });
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            { projectKey, dataSource: source, openCount: report.openCount, doneCount: report.doneCount, health: report.health, topActions: report.topActions },
            null,
            2,
          ),
        },
      ],
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
