import Resolver from "@forge/resolver";
import { triageProject, ghostDone, staleIssues } from "./engine/triage.js";
import { fetchProjectIssues } from "./jira.js";

/**
 * Action handlers behind the rovo:agent module and the rovo:mcp module.
 * One function backs every action; the engine is shared with the UI,
 * so the agent, the MCP tools and the dashboard always agree.
 *
 * Action payloads arrive as { projectKey, staleDays? }.
 * The project key comes from the Rovo conversation context; when it is
 * absent we fall back to the first project the app can see.
 */
const resolver = new Resolver();

async function getIssues(payload) {
  const projectKey = payload.projectKey || payload.project || "WEB";
  const issues = await fetchProjectIssues(projectKey);
  return { projectKey, issues };
}

resolver.define("triage-project", async ({ payload }) => {
  const { projectKey, issues } = await getIssues(payload);
  const staleDays = Number(payload.staleDays) || 30;
  return triageProject(projectKey, issues, { staleDays });
});

resolver.define("ghost-done", async ({ payload }) => {
  const { projectKey, issues } = await getIssues(payload);
  return { projectKey, count: ghostDone(issues).length, findings: ghostDone(issues) };
});

resolver.define("stale-issues", async ({ payload }) => {
  const { projectKey, issues } = await getIssues(payload);
  const staleDays = Number(payload.staleDays) || 30;
  const limit = Number(payload.limit) || 20;
  const found = staleIssues(issues, staleDays).slice(0, limit);
  return { projectKey, count: found.length, findings: found };
});

export const handler = resolver.getDefinitions();
