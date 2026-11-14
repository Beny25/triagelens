/**
 * Smoke-test the TriageLens MCP server over stdio using the real MCP client.
 * Run: node scripts/mcp-smoke.mjs
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "node",
  args: ["dist/mcp/server.js"],
  cwd: new URL("..", import.meta.url).pathname,
});
const client = new Client({ name: "triagelens-smoke", version: "0.1.0" }, { capabilities: {} });
await client.connect(transport);

const tools = await client.listTools();
console.log("tools:", tools.tools.map((t) => t.name).join(", "));

const health = await client.callTool({
  name: "backlog_health",
  arguments: { projectKey: "WEB" },
});
console.log("\nbacklog_health(WEB):");
console.log(health.content[0].text);

const triage = await client.callTool({
  name: "triage_project",
  arguments: { projectKey: "WEB", staleDays: 30 },
});
const report = JSON.parse(triage.content[0].text);
console.log(
  `\ntriage_project(WEB): health ${report.health.score}/100 grade ${report.health.grade}, ` +
    `ghost ${report.ghostDone.length}, stale ${report.stale.length}, orphans ${report.orphans.length}, source=${report.dataSource}`,
);

await client.close();
console.log("\nMCP smoke test OK");
