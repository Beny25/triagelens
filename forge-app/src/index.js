import Resolver from "@forge/resolver";
import { triageProject } from "./engine/triage.js";
import { fetchProjectIssues } from "./jira.js";

/**
 * Resolver for the UI Kit frontend (project page + issue panel).
 * The frontend calls `getTriage` with the current project key and renders
 * the health score, the ghost-done list, the stale list and the orphans.
 */
const resolver = new Resolver();

resolver.define("getTriage", async ({ payload, context }) => {
  const projectKey =
    payload.projectKey ||
    (context && context.extension && context.extension.project && context.extension.project.key) ||
    "WEB";
  const staleDays = Number(payload.staleDays) || 30;
  const issues = await fetchProjectIssues(projectKey);
  return triageProject(projectKey, issues, { staleDays });
});

export const handler = resolver.getDefinitions();
