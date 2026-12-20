#!/usr/bin/env node
/**
 * TriageLens demo seed — creates example issues in a Jira project so the
 * TriageLens page shows real findings instead of a clean 100/100.
 *
 * Usage (env vars are the same ones used for `forge login`):
 *   export FORGE_EMAIL=you@example.com
 *   export FORGE_API_TOKEN=your-atlassian-api-token
 *   node tools/seed-demo.mjs [--site vanilla-triagelens.atlassian.net] [--project WEB] [--force]
 *
 * What it seeds, matched to the engine rules in forge-app/src/engine/triage.js:
 *   - Ghost-done R1: open issues targeting fixVersion "v1.0", which this
 *     script creates and marks released with a past release date.
 *   - Ghost-done R2: an open subtask whose parent is transitioned to Done
 *     (skipped with a warning if the project has no subtask issue type).
 *   - Orphans: open issues with no assignee, no description and no links.
 *   - Healthy open + Done issues, so the score is a believable mix.
 *
 * Honest limitation: "stale" (no update in 30+ days) cannot be seeded —
 * Jira does not let the API backdate an issue's `updated` timestamp.
 * The seeded issues will naturally go stale if left untouched for a month.
 *
 * Safe to re-run: every seeded issue carries the label "triagelens-demo";
 * if any already exist in the project the script stops (use --force to
 * seed another batch anyway).
 */

const args = process.argv.slice(2);
function argValue(flag, fallback) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const SITE = argValue("--site", "vanilla-triagelens.atlassian.net");
const PROJECT = argValue("--project", "WEB");
const FORCE = args.includes("--force");
const LABEL = "triagelens-demo";
const VERSION_NAME = "v1.0";

const email = process.env.FORGE_EMAIL;
const token = process.env.FORGE_API_TOKEN;
if (!email || !token) {
  console.error("Set FORGE_EMAIL and FORGE_API_TOKEN first (same env vars as forge login).");
  process.exit(1);
}
const auth = "Basic " + Buffer.from(`${email}:${token}`).toString("base64");

async function jira(method, path, body) {
  const res = await fetch(`https://${SITE}${path}`, {
    method,
    headers: { Authorization: auth, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* keep null */ }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  }
  return json;
}

function adf(text) {
  return {
    type: "doc",
    version: 1,
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  };
}

async function createIssue(fields) {
  const created = await jira("POST", "/rest/api/3/issue", { fields });
  console.log(`  created ${created.key}  ${fields.summary}`);
  return created.key;
}

async function transitionTo(key, categoryKey) {
  const { transitions } = await jira("GET", `/rest/api/3/issue/${key}/transitions`);
  const t = (transitions || []).find(
    (tr) => tr.to && tr.to.statusCategory && tr.to.statusCategory.key === categoryKey,
  );
  if (!t) {
    console.warn(`  ! ${key}: no transition to statusCategory "${categoryKey}", left as-is`);
    return false;
  }
  await jira("POST", `/rest/api/3/issue/${key}/transitions`, { transition: { id: t.id } });
  console.log(`  ${key} -> ${t.to.name}`);
  return true;
}

async function main() {
  console.log(`Seeding TriageLens demo data into ${PROJECT} on ${SITE} ...`);

  // Idempotency guard.
  const jql = encodeURIComponent(`project = ${PROJECT} AND labels = ${LABEL}`);
  const existing = await jira("GET", `/rest/api/3/search/jql?jql=${jql}&maxResults=1&fields=summary`);
  if ((existing.issues || []).length > 0 && !FORCE) {
    console.log(`Demo issues already exist in ${PROJECT} (label ${LABEL}). Nothing to do; use --force to seed more.`);
    return;
  }

  const me = await jira("GET", "/rest/api/3/myself");
  const project = await jira("GET", `/rest/api/3/project/${PROJECT}`);
  const issueTypes = project.issueTypes || [];
  const taskType = issueTypes.find((t) => !t.subtask && /task/i.test(t.name)) || issueTypes.find((t) => !t.subtask);
  const subtaskType = issueTypes.find((t) => t.subtask);
  if (!taskType) throw new Error(`Project ${PROJECT} has no non-subtask issue type`);
  const base = { project: { key: PROJECT }, labels: [LABEL] };
  const owned = { assignee: { accountId: me.accountId } };

  // Released fixVersion in the past -> ghost-done signal R1.
  let version = (project.versions || []).find((v) => v.name === VERSION_NAME);
  if (!version) {
    version = await jira("POST", "/rest/api/3/version", {
      name: VERSION_NAME,
      projectId: project.id,
      description: "TriageLens demo release",
    });
    console.log(`  created version ${VERSION_NAME}`);
  }
  if (!version.released) {
    const releaseDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await jira("PUT", `/rest/api/3/version/${version.id}`, { released: true, releaseDate });
    console.log(`  version ${VERSION_NAME} marked released (${releaseDate})`);
  }

  console.log("Ghost-done (open, but fixVersion already shipped):");
  await createIssue({
    ...base, ...owned, issuetype: { id: taskType.id },
    summary: "Fix password reset email not arriving",
    description: adf("Shipped in v1.0, users confirmed the fix. Ticket was never closed."),
    priority: { name: "Highest" },
    fixVersions: [{ name: VERSION_NAME }],
  });
  await createIssue({
    ...base, ...owned, issuetype: { id: taskType.id },
    summary: "Add dark mode toggle to settings",
    description: adf("Live since the v1.0 release, still sitting in the open backlog."),
    priority: { name: "High" },
    fixVersions: [{ name: VERSION_NAME }],
  });

  console.log("Ghost-done (open subtask of a Done parent):");
  const parentKey = await createIssue({
    ...base, ...owned, issuetype: { id: taskType.id },
    summary: "Checkout revamp",
    description: adf("Parent epic for the checkout work, completed."),
    priority: { name: "High" },
  });
  if (subtaskType) {
    await createIssue({
      ...base, ...owned, issuetype: { id: subtaskType.id }, parent: { key: parentKey },
      summary: "Update checkout empty-state copy",
      description: adf("Copy was updated with the parent work; subtask left open."),
      priority: { name: "Medium" },
    });
  } else {
    console.warn("  ! project has no subtask issue type, skipping the subtask ghost");
  }
  await transitionTo(parentKey, "done");

  console.log("Orphans (no assignee, no description, no links):");
  for (const summary of [
    "Investigate slow dashboard",
    "Something wrong with exports?",
    "Clean up old feature flags",
  ]) {
    await createIssue({ ...base, issuetype: { id: taskType.id }, summary });
  }

  console.log("Healthy open issues:");
  await createIssue({
    ...base, ...owned, issuetype: { id: taskType.id },
    summary: "Add CSV export to reports page",
    description: adf("Export the current report view as CSV, respecting active filters."),
    priority: { name: "Medium" },
  });
  const inProgressKey = await createIssue({
    ...base, ...owned, issuetype: { id: taskType.id },
    summary: "Upgrade Node runtime to 22 LTS",
    description: adf("Bump CI and production images, run the full test suite."),
    priority: { name: "High" },
  });
  await transitionTo(inProgressKey, "indeterminate");

  console.log("Done issues:");
  const doneKey = await createIssue({
    ...base, ...owned, issuetype: { id: taskType.id },
    summary: "Fix login redirect loop on Safari",
    description: adf("Cookie SameSite fix, verified in production."),
    priority: { name: "High" },
  });
  await transitionTo(doneKey, "done");

  console.log("\nDone. Open the TriageLens tab in Jira and hit Refresh.");
  console.log("Expected: 3 ghost-done, 3 orphans, 0 stale (stale needs 30 real days; Jira locks the updated date).");
}

main().catch((err) => {
  console.error(`\nSeed failed: ${err.message}`);
  process.exit(1);
});
