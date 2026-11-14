import api, { route } from "@forge/api";

/**
 * Read a Jira project's issues through the Forge API and map them to the
 * TriageLens engine's normalized model. Mirrors src/mcp/jiraClient.ts
 * (the standalone MCP server) so the Forge app and the MCP server behave
 * identically on the same project.
 */

const PRIORITY_MAP = {
  Highest: "Highest",
  High: "High",
  Medium: "Medium",
  Low: "Low",
  Lowest: "Lowest",
};

function toStatusCategory(key) {
  if (key === "done") return "done";
  if (key === "indeterminate") return "indeterminate";
  return "new";
}

export function mapJiraIssue(raw) {
  const f = raw.fields || {};
  const links = [];
  for (const l of f.issuelinks || []) {
    if (l.outwardIssue) {
      links.push({
        type: (l.type && l.type.outward) || (l.type && l.type.name) || "relates to",
        linkedKey: l.outwardIssue.key,
        linkedStatusCategory: toStatusCategory(
          l.outwardIssue.fields && l.outwardIssue.fields.status && l.outwardIssue.fields.status.statusCategory && l.outwardIssue.fields.status.statusCategory.key,
        ),
      });
    }
    if (l.inwardIssue) {
      links.push({
        type: (l.type && l.type.inward) || (l.type && l.type.name) || "relates to",
        linkedKey: l.inwardIssue.key,
        linkedStatusCategory: toStatusCategory(
          l.inwardIssue.fields && l.inwardIssue.fields.status && l.inwardIssue.fields.status.statusCategory && l.inwardIssue.fields.status.statusCategory.key,
        ),
      });
    }
  }
  const description =
    typeof f.description === "string"
      ? f.description
      : (f.description && f.description.content && f.description.content[0] && f.description.content[0].content && f.description.content[0].content[0] && f.description.content[0].content[0].text) || null;
  return {
    key: raw.key,
    summary: f.summary || "",
    status: (f.status && f.status.name) || "Unknown",
    statusCategory: toStatusCategory(f.status && f.status.statusCategory && f.status.statusCategory.key),
    priority: PRIORITY_MAP[(f.priority && f.priority.name) || "Medium"] || "Medium",
    assignee: (f.assignee && f.assignee.displayName) || null,
    created: f.created,
    updated: f.updated,
    description,
    issueLinks: links,
    fixVersions: (f.fixVersions || []).map((v) => ({
      name: v.name,
      released: Boolean(v.released),
      releaseDate: v.releaseDate || null,
    })),
    parentKey: (f.parent && f.parent.key) || null,
    parentStatusCategory: f.parent
      ? toStatusCategory(f.parent.fields && f.parent.fields.status && f.parent.fields.status.statusCategory && f.parent.fields.status.statusCategory.key)
      : null,
    commentCount: (f.comment && f.comment.total) || 0,
    labels: f.labels || [],
  };
}

const SEARCH_FIELDS =
  "summary,status,priority,assignee,created,updated,description,issuelinks,fixVersions,parent,comment,labels";

export async function fetchProjectIssues(projectKey) {
  const out = [];
  let startAt = 0;
  const maxResults = 100;
  for (;;) {
    const res = await api
      .asApp()
      .requestJira(
        route`/rest/api/3/search/jql?jql=${`project = ${projectKey} ORDER BY updated DESC`}&fields=${SEARCH_FIELDS}&startAt=${startAt}&maxResults=${maxResults}`,
      );
    if (!res.ok) throw new Error(`Jira search failed (${res.status})`);
    const body = await res.json();
    for (const raw of body.issues || []) out.push(mapJiraIssue(raw));
    startAt += (body.issues || []).length;
    if (startAt >= (body.total || 0) || (body.issues || []).length === 0) break;
  }
  return out;
}
