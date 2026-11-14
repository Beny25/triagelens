/**
 * Build the TriageLens demo dashboard (static HTML) from out/report.json.
 * Run: node scripts/build-dashboard.mjs  (after `npm run demo`)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const report = JSON.parse(readFileSync(new URL("../out/report.json", import.meta.url), "utf8"));

const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const gradeColor = { A: "#36b37e", B: "#36b37e", C: "#ffab00", D: "#ff5630", F: "#ff5630" };
const prioColor = { Highest: "#de350b", High: "#ff5630", Medium: "#ffab00", Low: "#2684ff", Lowest: "#8993a4" };

const row = (f) => `<tr>
  <td><strong>${esc(f.key)}</strong></td>
  <td>${esc(f.summary)}</td>
  <td><span class="pill" style="background:${prioColor[f.priority]}">${esc(f.priority)}</span></td>
  <td>${f.daysSinceUpdate}d</td>
  <td>${esc(f.reason)}</td>
</tr>`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>TriageLens — Backlog health ${report.health.score}/100 (grade ${report.health.grade})</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#e2e8f0;margin:0;padding:32px}
h1{font-size:26px;margin:0 0 4px}.sub{color:#94a3b8;margin:0 0 24px}
.cards{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:28px}
.card{background:#1e293b;border-radius:12px;padding:20px 24px;min-width:180px;flex:1}
.card .n{font-size:34px;font-weight:800}.card .l{color:#94a3b8;font-size:13px;margin-top:4px}
.score{font-size:44px;font-weight:800;color:${gradeColor[report.health.grade]}}
h2{font-size:18px;margin:28px 0 10px;border-bottom:1px solid #334155;padding-bottom:6px}
table{width:100%;border-collapse:collapse;font-size:14px}
th{text-align:left;color:#94a3b8;font-weight:600;padding:8px;border-bottom:1px solid #334155}
td{padding:8px;border-bottom:1px solid #1e293b;vertical-align:top}
.pill{color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;white-space:nowrap}
.actions{background:#1e293b;border-radius:12px;padding:16px 20px}
.actions li{margin:6px 0}
.note{color:#94a3b8;font-size:13px;margin-top:28px}
</style></head><body>
<h1>TriageLens — Jira backlog hygiene copilot</h1>
<p class="sub">Project <strong>${esc(report.projectKey)}</strong> · demo data (mock project WEB) · generated ${esc(report.generatedAt.slice(0, 10))} · Codegeist 2026 — Apps for Software Teams</p>
<div class="cards">
  <div class="card"><div class="score">${report.health.score}<span style="font-size:20px;color:#94a3b8">/100</span></div><div class="l">Backlog health · grade ${report.health.grade}</div></div>
  <div class="card"><div class="n">${report.openCount}</div><div class="l">Open issues (${report.doneCount} done)</div></div>
  <div class="card"><div class="n">${report.ghostDone.length}</div><div class="l">Ghost-done (work shipped, ticket open)</div></div>
  <div class="card"><div class="n">${report.stale.length}</div><div class="l">Stale (no update in 30+ days)</div></div>
  <div class="card"><div class="n">${report.orphans.length}</div><div class="l">Orphans (no owner, no description, no links)</div></div>
</div>
<div class="actions"><strong>Top actions</strong><ul>${report.topActions.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>
<h2>Ghost-done — work shipped, ticket still open</h2>
<table><tr><th>Issue</th><th>Summary</th><th>Priority</th><th>Quiet</th><th>Why it looks done</th></tr>
${report.ghostDone.map(row).join("")}</table>
<h2>Stale — no update in 30+ days (riskiest first)</h2>
<table><tr><th>Issue</th><th>Summary</th><th>Priority</th><th>Quiet</th><th>Reason</th></tr>
${report.stale.map(row).join("")}</table>
<h2>Orphans — no owner, no description, no links</h2>
<table><tr><th>Issue</th><th>Summary</th><th>Priority</th><th>Quiet</th><th>Reason</th></tr>
${report.orphans.map(row).join("")}</table>
<p class="note">TriageLens is a Forge app + MCP server for Atlassian Codegeist 2026. The same engine powers the Jira project page, the Rovo agent and the MCP tools. Demo data only — connect a real Jira project to triage live data.</p>
</body></html>`;

mkdirSync(new URL("../dashboard", import.meta.url), { recursive: true });
writeFileSync(new URL("../dashboard/index.html", import.meta.url), html);
console.log("dashboard written to dashboard/index.html");
