import type {
  Finding,
  FixVersion,
  HealthScore,
  JiraIssue,
  Priority,
  TriageReport,
} from "./types.js";

export const PRIORITY_WEIGHT: Record<Priority, number> = {
  Highest: 5,
  High: 4,
  Medium: 3,
  Low: 2,
  Lowest: 1,
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysBetween(a: Date, b: Date): number {
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / MS_PER_DAY));
}

function isOpen(issue: JiraIssue): boolean {
  return issue.statusCategory !== "done";
}

function daysSinceUpdate(issue: JiraIssue, now: Date): number {
  return daysBetween(new Date(issue.updated), now);
}

/** A fixVersion counts as shipped when it is marked released or its release date is in the past. */
function versionShipped(v: FixVersion, now: Date): boolean {
  if (v.released) return true;
  if (v.releaseDate) return new Date(v.releaseDate).getTime() <= now.getTime();
  return false;
}

/**
 * Ghost-done: an issue that is still open even though the work is done.
 * Three independent signals (any one is enough):
 *  R1 — it targets a fixVersion that has already shipped.
 *  R2 — it is a subtask whose parent issue is Done.
 *  R3 — it is linked to a Done issue and has had no activity in 30+ days.
 */
export function ghostDone(issues: JiraIssue[], now: Date = new Date()): Finding[] {
  const out: Finding[] = [];
  for (const issue of issues) {
    if (!isOpen(issue)) continue;
    const days = daysSinceUpdate(issue, now);
    let reason = "";
    let confidence: "high" | "medium" = "high";

    const shipped = issue.fixVersions.find((v) => versionShipped(v, now));
    if (shipped) {
      reason = `Targets fixVersion ${shipped.name}, which already shipped, but the issue is still ${issue.status}.`;
    } else if (issue.parentKey && issue.parentStatusCategory === "done") {
      reason = `Subtask of ${issue.parentKey}, which is Done, but this subtask is still ${issue.status}.`;
    } else if (
      days >= 30 &&
      issue.issueLinks.some(
        (l) =>
          l.linkedStatusCategory === "done" &&
          /block|relat|depend/i.test(l.type),
      )
    ) {
      const done = issue.issueLinks.find((l) => l.linkedStatusCategory === "done");
      reason = `Linked to ${done?.linkedKey ?? "a Done issue"} and untouched for ${days} days — the work looks finished.`;
      confidence = "medium";
    }
    if (!reason) continue;

    out.push({
      kind: "ghost-done",
      key: issue.key,
      summary: issue.summary,
      status: issue.status,
      priority: issue.priority,
      assignee: issue.assignee,
      daysSinceUpdate: days,
      confidence,
      reason,
      action: `Close ${issue.key} as Done (or move it out of the open backlog).`,
      score: 10 + PRIORITY_WEIGHT[issue.priority],
    });
  }
  // Highest-priority ghosts first.
  return out.sort((a, b) => b.score - a.score);
}

/**
 * Stale radar: open issues with no update in `staleDays` or more.
 * Ranked by days-stale x priority weight, so the riskiest stale work
 * surfaces first instead of the merely oldest.
 */
export function staleIssues(
  issues: JiraIssue[],
  staleDays = 30,
  now: Date = new Date(),
): Finding[] {
  const out: Finding[] = [];
  for (const issue of issues) {
    if (!isOpen(issue)) continue;
    const days = daysSinceUpdate(issue, now);
    if (days < staleDays) continue;
    out.push({
      kind: "stale",
      key: issue.key,
      summary: issue.summary,
      status: issue.status,
      priority: issue.priority,
      assignee: issue.assignee,
      daysSinceUpdate: days,
      confidence: "high",
      reason: `No update in ${days} days (last touched ${issue.updated.slice(0, 10)}).`,
      action:
        issue.assignee == null
          ? `Assign ${issue.key} an owner, or close it if it is no longer needed.`
          : `Nudge ${issue.assignee}: still needed, or close ${issue.key}?`,
      score: days * PRIORITY_WEIGHT[issue.priority],
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

/**
 * Orphan: an open issue with no assignee, no description and no links.
 * It carries no context at all — nobody owns it and nothing explains it.
 */
export function orphans(issues: JiraIssue[], now: Date = new Date()): Finding[] {
  const out: Finding[] = [];
  for (const issue of issues) {
    if (!isOpen(issue)) continue;
    const hasDescription = (issue.description ?? "").trim().length > 0;
    if (issue.assignee != null || hasDescription || issue.issueLinks.length > 0) continue;
    const days = daysSinceUpdate(issue, now);
    out.push({
      kind: "orphan",
      key: issue.key,
      summary: issue.summary,
      status: issue.status,
      priority: issue.priority,
      assignee: null,
      daysSinceUpdate: days,
      confidence: "high",
      reason: "No assignee, no description and no linked issues — nothing explains this ticket.",
      action: `Give ${issue.key} an owner and a one-line description, or delete it.`,
      score: 5 + PRIORITY_WEIGHT[issue.priority],
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** 0-100 backlog health score. 100 = clean; every finding deducts points (capped per class). */
export function healthScore(report: {
  openCount: number;
  ghostDone: Finding[];
  stale: Finding[];
  orphans: Finding[];
}): HealthScore {
  const ghostDonePenalty = Math.min(20, report.ghostDone.length * 2);
  const stalePenalty = Math.min(25, report.stale.length * 1);
  const orphanPenalty = Math.min(20, report.orphans.length * 2);
  // Extra penalty when a large share of the open backlog is problematic.
  // Count each issue once even if it appears in several finding lists.
  const uniqueProblematic = new Set<string>();
  for (const f of [...report.ghostDone, ...report.stale, ...report.orphans])
    uniqueProblematic.add(f.key);
  const sharePenalty =
    report.openCount > 0 && uniqueProblematic.size / report.openCount > 0.3 ? 10 : 0;
  const score = Math.max(
    0,
    100 - ghostDonePenalty - stalePenalty - orphanPenalty - sharePenalty,
  );
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return {
    score,
    grade,
    breakdown: {
      ghostDoneCount: report.ghostDone.length,
      ghostDonePenalty,
      staleCount: report.stale.length,
      stalePenalty,
      orphanCount: report.orphans.length,
      orphanPenalty,
    },
  };
}

/** Run the full triage for one project. */
export function triageProject(
  projectKey: string,
  issues: JiraIssue[],
  opts: { staleDays?: number; now?: Date } = {},
): TriageReport {
  const now = opts.now ?? new Date();
  const staleDays = opts.staleDays ?? 30;
  const open = issues.filter(isOpen);
  const done = issues.filter((i) => !isOpen(i));
  const ghost = ghostDone(issues, now);
  const stale = staleIssues(issues, staleDays, now);
  const orph = orphans(issues, now);
  const health = healthScore({
    openCount: open.length,
    ghostDone: ghost,
    stale,
    orphans: orph,
  });

  const topActions: string[] = [];
  if (ghost.length > 0)
    topActions.push(`Close ${ghost.length} ghost-done issue(s) — the work already shipped.`);
  if (stale.length > 0)
    topActions.push(
      `Review ${stale.length} stale issue(s); the top one is ${stale[0].key} (${stale[0].daysSinceUpdate} days quiet).`,
    );
  if (orph.length > 0)
    topActions.push(`Give ${orph.length} orphan issue(s) an owner or delete them.`);
  if (topActions.length === 0)
    topActions.push("Backlog is clean — nothing to triage today.");

  return {
    projectKey,
    generatedAt: now.toISOString(),
    openCount: open.length,
    doneCount: done.length,
    ghostDone: ghost,
    stale,
    orphans: orph,
    health,
    topActions,
  };
}
