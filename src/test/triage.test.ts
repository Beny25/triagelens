import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ghostDone,
  healthScore,
  orphans,
  staleIssues,
  triageProject,
} from "../engine/triage.js";
import { MOCK_NOW, mockIssues } from "../data/mockProject.js";

describe("TriageLens engine — mock project WEB (now = 2026-11-14)", () => {
  it("counts open vs done", () => {
    const r = triageProject("WEB", mockIssues, { now: MOCK_NOW });
    assert.equal(r.openCount, 12);
    assert.equal(r.doneCount, 2);
  });

  it("finds the 3 ghost-done issues (R1 version, R2 parent, R3 linked)", () => {
    const keys = ghostDone(mockIssues, MOCK_NOW).map((f) => f.key);
    assert.deepEqual(keys, ["WEB-101", "WEB-102", "WEB-103"]);
  });

  it("finds 7 stale issues, ranked riskiest first (WEB-104 on top)", () => {
    const stale = staleIssues(mockIssues, 30, MOCK_NOW);
    assert.equal(stale.length, 7);
    assert.equal(stale[0].key, "WEB-104");
    assert.equal(stale[0].daysSinceUpdate, 62);
    // A healthy, recently-touched issue is never stale.
    assert.ok(!stale.some((f) => f.key === "WEB-110"));
  });

  it("finds the 2 orphans (no owner, no description, no links)", () => {
    const keys = orphans(mockIssues, MOCK_NOW).map((f) => f.key);
    assert.deepEqual(keys, ["WEB-108", "WEB-109"]);
  });

  it("scores the messy mock backlog 73 / C", () => {
    const r = triageProject("WEB", mockIssues, { now: MOCK_NOW });
    assert.equal(r.health.score, 73);
    assert.equal(r.health.grade, "C");
    assert.deepEqual(r.health.breakdown, {
      ghostDoneCount: 3,
      ghostDonePenalty: 6,
      staleCount: 7,
      stalePenalty: 7,
      orphanCount: 2,
      orphanPenalty: 4,
    });
  });

  it("gives a clean project 100 / A and no findings", () => {
    const clean = mockIssues.filter((i) => ["WEB-110", "WEB-111", "WEB-112", "WEB-90"].includes(i.key));
    const r = triageProject("WEB", clean, { now: MOCK_NOW });
    assert.equal(r.health.score, 100);
    assert.equal(r.health.grade, "A");
    assert.equal(r.ghostDone.length, 0);
    assert.equal(r.stale.length, 0);
    assert.equal(r.orphans.length, 0);
    assert.equal(r.topActions[0], "Backlog is clean — nothing to triage today.");
  });

  it("scores an empty project 100 / A", () => {
    const h = healthScore({ openCount: 0, ghostDone: [], stale: [], orphans: [] });
    assert.equal(h.score, 100);
    assert.equal(h.grade, "A");
  });
});
