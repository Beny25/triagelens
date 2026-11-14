import ForgeReconciler, { Text, Heading, SectionMessage, Table, Head, Row, Cell, Lozenge, Button, useState, useEffect } from "@forge/ui";
import { invoke, view } from "@forge/bridge";

const gradeTone = { A: "success", B: "success", C: "inProgress", D: "moved", F: "removed" };

const App = () => {
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [staleDays, setStaleDays] = useState(30);

  useEffect(async () => {
    try {
      const ctx = await view.getContext();
      const projectKey =
        (ctx && ctx.extension && ctx.extension.project && ctx.extension.project.key) || "WEB";
      const data = await invoke("getTriage", { projectKey, staleDays });
      setReport(data);
    } catch (e) {
      setError(String(e && e.message ? e.message : e));
    }
  }, [staleDays]);

  if (error) {
    return (
      <SectionMessage title="TriageLens could not read this project" appearance="error">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!report) return <Text>Running the triage…</Text>;

  const { health } = report;
  return (
    <>
      <Heading size="large">
        TriageLens — Backlog health {health.score}/100 (grade {health.grade})
      </Heading>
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

      <Heading size="medium">Ghost-done — work shipped, ticket still open ({report.ghostDone.length})</Heading>
      {report.ghostDone.length === 0 ? (
        <Text>None. Nothing shipped without being closed.</Text>
      ) : (
        <Table>
          <Head>
            <Cell><Text>Issue</Text></Cell>
            <Cell><Text>Priority</Text></Cell>
            <Cell><Text>Why it looks done</Text></Cell>
          </Head>
          {report.ghostDone.map((f) => (
            <Row key={f.key}>
              <Cell><Text>{f.key} — {f.summary}</Text></Cell>
              <Cell><Lozenge appearance={f.priority === "Highest" || f.priority === "High" ? "removed" : "default"} text={f.priority} /></Cell>
              <Cell><Text>{f.reason}</Text></Cell>
            </Row>
          ))}
        </Table>
      )}

      <Heading size="medium">Stale — no update in {staleDays}+ days ({report.stale.length})</Heading>
      {report.stale.length === 0 ? (
        <Text>None. Every open issue was touched recently.</Text>
      ) : (
        <Table>
          <Head>
            <Cell><Text>Issue</Text></Cell>
            <Cell><Text>Quiet for</Text></Cell>
            <Cell><Text>Owner</Text></Cell>
          </Head>
          {report.stale.slice(0, 10).map((f) => (
            <Row key={f.key}>
              <Cell><Text>{f.key} — {f.summary}</Text></Cell>
              <Cell><Text>{f.daysSinceUpdate} days</Text></Cell>
              <Cell><Text>{f.assignee || "Unassigned"}</Text></Cell>
            </Row>
          ))}
        </Table>
      )}

      <Heading size="medium">Orphans — no owner, no description, no links ({report.orphans.length})</Heading>
      {report.orphans.length === 0 ? (
        <Text>None. Every issue has an owner or some context.</Text>
      ) : (
        <Table>
          <Head>
            <Cell><Text>Issue</Text></Cell>
            <Cell><Text>Summary</Text></Cell>
          </Head>
          {report.orphans.map((f) => (
            <Row key={f.key}>
              <Cell><Text>{f.key}</Text></Cell>
              <Cell><Text>{f.summary}</Text></Cell>
            </Row>
          ))}
        </Table>
      )}
      <Button text="Refresh" onClick={async () => {
        const ctx = await view.getContext();
        const projectKey = (ctx && ctx.extension && ctx.extension.project && ctx.extension.project.key) || "WEB";
        setReport(await invoke("getTriage", { projectKey, staleDays }));
      }} />
    </>
  );
};

ForgeReconciler.render(<App />);
