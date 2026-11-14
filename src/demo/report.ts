#!/usr/bin/env node
/**
 * Demo: run the TriageLens engine over the mock project and print a
 * human-readable report (also written to out/report.json for the dashboard).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { triageProject } from "../engine/triage.js";
import { MOCK_NOW, MOCK_PROJECT_KEY, mockIssues } from "../data/mockProject.js";

const report = triageProject(MOCK_PROJECT_KEY, mockIssues, { now: MOCK_NOW });
mkdirSync(new URL("../../out", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../../out/report.json", import.meta.url),
  JSON.stringify(report, null, 2),
);

const bar = (n: number) => "█".repeat(n) + "░".repeat(Math.max(0, 10 - n));
console.log(`\nTriageLens — project ${report.projectKey} (demo data, as of ${MOCK_NOW.toISOString().slice(0, 10)})`);
console.log(`Open: ${report.openCount}  Done: ${report.doneCount}`);
console.log(`Backlog health: ${report.health.score}/100 (grade ${report.health.grade}) ${bar(Math.round(report.health.score / 10))}`);
console.log(`  ghost-done ${report.health.breakdown.ghostDoneCount} (-${report.health.breakdown.ghostDonePenalty})  stale ${report.health.breakdown.staleCount} (-${report.health.breakdown.stalePenalty})  orphans ${report.health.breakdown.orphanCount} (-${report.health.breakdown.orphanPenalty})`);
console.log("\nGhost-done (work shipped, ticket still open):");
for (const f of report.ghostDone) console.log(`  ${f.key} [${f.priority}] ${f.summary} — ${f.reason}`);
console.log("\nStale (no update in 30+ days):");
for (const f of report.stale) console.log(`  ${f.key} [${f.priority}] ${f.daysSinceUpdate}d quiet — ${f.summary}`);
console.log("\nOrphans (no owner, no description, no links):");
for (const f of report.orphans) console.log(`  ${f.key} [${f.priority}] ${f.summary}`);
console.log("\nTop actions:");
for (const a of report.topActions) console.log(`  - ${a}`);
console.log("\nReport written to out/report.json\n");
