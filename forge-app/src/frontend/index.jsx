import React, { useState, useEffect, useCallback } from "react";
import ForgeReconciler, {
  Text,
  Heading,
  SectionMessage,
  DynamicTable,
  Lozenge,
  Button,
  Stack,
  Spinner,
} from "@forge/react";
import { invoke, view } from "@forge/bridge";

const gradeAppearance = { A: "success", B: "success", C: "inprogress", D: "moved", F: "removed" };

async function currentProjectKey() {
  try {
    const ctx = await view.getContext();
    return (
      (ctx && ctx.extension && ctx.extension.project && ctx.extension.project.key) || "WEB"
    );
  } catch (e) {
    return "WEB";
  }
}

const App = () => {
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const staleDays = 30;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const projectKey = await currentProjectKey();
      const data = await invoke("getTriage", { projectKey, staleDays });
      setReport(data);
    } catch (e) {
      setError(String(e && e.message ? e.message : e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !report) {
    return (
      <Stack space="space.100">
        <Spinner />
        <Text>Running the triage…</Text>
      </Stack>
    );
  }

  if (error) {
    return (
      <Stack space="space.200">
        <SectionMessage title="TriageLens could not read this project" appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
        <Button appearance="primary" onClick={load}>
          Try again
        </Button>
      </Stack>
    );
  }

  if (!report) return <Text>No triage data yet.</Text>;

  const { health } = report;
  return (
    <Stack space="space.300">
      <Heading size="large">
        TriageLens — Backlog health {health.score}/100 (grade {health.grade})
      </Heading>
      <Lozenge appearance={gradeAppearance[health.grade] || "default"} isBold>
        Grade {health.grade}
      </Lozenge>
      <Text>
        {report.openCount} open issues, {report.doneCount} done.{" "}
        {health.breakdown.ghostDoneCount} ghost-done · {health.breakdown.staleCount} stale ·{" "}
        {health.breakdown.orphanCount} orphans.
      </Text>
      <SectionMessage title="Top actions" appearance="info">
        {report.topActions.map((a) => (
          <Text key={a}>• {a}</Text>
        ))}
      </SectionMessage>

      <Heading size="medium">
        Ghost-done — work shipped, ticket still open ({report.ghostDone.length})
      </Heading>
      {report.ghostDone.length === 0 ? (
        <Text>None. Nothing shipped without being closed.</Text>
      ) : (
        <DynamicTable
          head={{
            cells: [
              { key: "issue", content: "Issue" },
              { key: "priority", content: "Priority" },
              { key: "why", content: "Why it looks done" },
            ],
          }}
          rows={report.ghostDone.map((f) => ({
            key: f.key,
            cells: [
              { key: "issue", content: `${f.key} — ${f.summary}` },
              {
                key: "priority",
                content: (
                  <Lozenge
                    appearance={f.priority === "Highest" || f.priority === "High" ? "removed" : "default"}
                  >
                    {f.priority}
                  </Lozenge>
                ),
              },
              { key: "why", content: f.reason },
            ],
          }))}
        />
      )}

      <Heading size="medium">
        Stale — no update in {staleDays}+ days ({report.stale.length})
      </Heading>
      {report.stale.length === 0 ? (
        <Text>None. Every open issue was touched recently.</Text>
      ) : (
        <DynamicTable
          head={{
            cells: [
              { key: "issue", content: "Issue" },
              { key: "quiet", content: "Quiet for" },
              { key: "owner", content: "Owner" },
            ],
          }}
          rows={report.stale.slice(0, 10).map((f) => ({
            key: f.key,
            cells: [
              { key: "issue", content: `${f.key} — ${f.summary}` },
              { key: "quiet", content: `${f.daysSinceUpdate} days` },
              { key: "owner", content: f.assignee || "Unassigned" },
            ],
          }))}
        />
      )}

      <Heading size="medium">
        Orphans — no owner, no description, no links ({report.orphans.length})
      </Heading>
      {report.orphans.length === 0 ? (
        <Text>None. Every issue has an owner or some context.</Text>
      ) : (
        <DynamicTable
          head={{
            cells: [
              { key: "issue", content: "Issue" },
              { key: "summary", content: "Summary" },
            ],
          }}
          rows={report.orphans.map((f) => ({
            key: f.key,
            cells: [
              { key: "issue", content: f.key },
              { key: "summary", content: f.summary },
            ],
          }))}
        />
      )}
      <Button appearance="primary" onClick={load} isDisabled={loading}>
        {loading ? "Refreshing…" : "Refresh"}
      </Button>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
