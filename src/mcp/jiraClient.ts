import type { JiraIssue, Priority, StatusCategory } from "../engine/types.js";

/**
 * Minimal Jira Cloud REST client (no Atlassian SDK needed).
 * Used by the standalone MCP server when the caller provides
 * JIRA_BASE_URL + JIRA_EMAIL + JIRA_API_TOKEN.
 * Without those env vars the MCP server falls back to the mock project.
 */

export interface JiraConfig {
  baseUrl: string; // e.g. https://your-site.atlassian.net
  email: string;
  apiToken: string;
}

export function jiraConfigFromEnv(): JiraConfig | null {
  const baseUrl = process.env.JIRA_BASE_URL;
  const email = process.env.JIRA_EMAIL;
  const apiToken = process.env.JIRA_API_TOKEN;
  if (!baseUrl || !email || !apiToken) return null;
  return { baseUrl: baseUrl.replace(/\/$/, ""), email, apiToken };
}

const PRIORITY_MAP: Record<string, Priority> = {
  Highest: "Highest",
  High: "High",
  Medium: "Medium",
  Low: "Low",
  Lowest: "Lowest",
};

function toStatusCategory(key: string | undefined): StatusCategory {
  if (key === "done") return "done";
  if (key === "indeterminate") return "indeterminate";
  return "new";
}

/** Map one raw Jira REST issue to the engine's normalized model. */
export function mapJiraIssue(raw: any): JiraIssue {
  const f = raw.fields ?? {};
  const statusCat = toStatusCategory(f.status?.statusCategory?.key);
  const links: JiraIssue["issueLinks"] = [];
  for (const l of f.issuelinks ?? []) {
    if (l.outwardIssue) {
      links.push({
        type: l.type?.outward ?? l.type?.name ?? "relates to",
        linkedKey: l.outwardIssue.key,
        linkedStatusCategory: toStatusCategory(
          l.outwardIssue.fields?.status?.statusCategory?.key,
        ),
      });
    }
    if (l.inwardIssue) {
      links.push({
        type: l.type?.inward ?? l.type?.name ?? "relates to",
        linkedKey: l.inwardIssue.key,
        linkedStatusCategory: toStatusCategory(
          l.inwardIssue.fields?.status?.statusCategory?.key,
        ),
      });
    }
  }
  const description =
    typeof f.description === "string"
      ? f.description
      : (f.description?.content?.[0]?.content?.[0]?.text ?? null);
  return {
    key: raw.key,
    summary: f.summary ?? "",
    status: f.status?.name ?? "Unknown",
    statusCategory: statusCat,
    priority: PRIORITY_MAP[f.priority?.name ?? "Medium"] ?? "Medium",
    assignee: f.assignee?.displayName ?? null,
    created: f.created,
    updated: f.updated,
    description,
    issueLinks: links,
    fixVersions: (f.fixVersions ?? []).map((v: any) => ({
      name: v.name,
      released: Boolean(v.released),
      releaseDate: v.releaseDate ?? null,
    })),
    parentKey: f.parent?.key ?? null,
    parentStatusCategory: f.parent
      ? toStatusCategory(f.parent.fields?.status?.statusCategory?.key)
      : null,
    commentCount: f.comment?.total ?? 0,
    labels: f.labels ?? [],
  };
}

const SEARCH_FIELDS =
  "summary,status,priority,assignee,created,updated,description,issuelinks,fixVersions,parent,comment,labels";

/** Fetch all issues of a project via JQL (paginated). */
export async function fetchProjectIssues(
  cfg: JiraConfig,
  projectKey: string,
): Promise<JiraIssue[]> {
  const auth = Buffer.from(`${cfg.email}:${cfg.apiToken}`).toString("base64");
  const out: JiraIssue[] = [];
  let startAt = 0;
  const maxResults = 100;
  for (;;) {
    const url =
      `${cfg.baseUrl}/rest/api/3/search/jql` +
      `?jql=${encodeURIComponent(`project = ${projectKey} ORDER BY updated DESC`)}` +
      `&fields=${encodeURIComponent(SEARCH_FIELDS)}` +
      `&startAt=${startAt}&maxResults=${maxResults}`;
    const res = await fetch(url, {
      headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`Jira search failed (${res.status}): ${await res.text()}`);
    }
    const body: any = await res.json();
    for (const raw of body.issues ?? []) out.push(mapJiraIssue(raw));
    startAt += (body.issues ?? []).length;
    if (startAt >= (body.total ?? 0) || (body.issues ?? []).length === 0) break;
  }
  return out;
}
