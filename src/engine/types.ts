/**
 * TriageLens engine — normalized Jira issue model.
 * The engine is deliberately platform-free: it takes plain issue objects
 * (as returned by Jira REST / @forge/api requestJira) and returns findings.
 * The same engine backs the Forge app resolvers, the Rovo agent actions,
 * and the standalone MCP server, so behaviour is identical everywhere.
 */

export type StatusCategory = "new" | "indeterminate" | "done";
export type Priority = "Highest" | "High" | "Medium" | "Low" | "Lowest";

export interface IssueLink {
  /** Jira link type, e.g. "blocks", "relates to", "is blocked by", "is child of". */
  type: string;
  /** Key of the linked issue. */
  linkedKey: string;
  /** Status category of the linked issue ("new" | "indeterminate" | "done"). */
  linkedStatusCategory: StatusCategory;
}

export interface FixVersion {
  name: string;
  released: boolean;
  releaseDate: string | null; // ISO date, null when unset
}

export interface JiraIssue {
  key: string;
  summary: string;
  status: string;
  statusCategory: StatusCategory;
  priority: Priority;
  assignee: string | null;
  created: string; // ISO date
  updated: string; // ISO date
  description: string | null;
  issueLinks: IssueLink[];
  fixVersions: FixVersion[];
  parentKey: string | null;
  parentStatusCategory: StatusCategory | null;
  commentCount: number;
  labels: string[];
}

export type FindingKind = "ghost-done" | "stale" | "orphan";

export interface Finding {
  kind: FindingKind;
  key: string;
  summary: string;
  status: string;
  priority: Priority;
  assignee: string | null;
  /** Days since the issue was last updated. */
  daysSinceUpdate: number;
  /** "high" = strong evidence, "medium" = heuristic. */
  confidence: "high" | "medium";
  reason: string;
  /** Suggested next action for the team. */
  action: string;
  /** Numeric weight used for ranking (higher = clean up first). */
  score: number;
}

export interface HealthScore {
  score: number; // 0-100
  grade: "A" | "B" | "C" | "D" | "F";
  breakdown: {
    ghostDoneCount: number;
    ghostDonePenalty: number;
    staleCount: number;
    stalePenalty: number;
    orphanCount: number;
    orphanPenalty: number;
  };
}

export interface TriageReport {
  projectKey: string;
  generatedAt: string; // ISO timestamp
  openCount: number;
  doneCount: number;
  ghostDone: Finding[];
  stale: Finding[];
  orphans: Finding[];
  health: HealthScore;
  topActions: string[];
}
