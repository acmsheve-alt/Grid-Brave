import { describe, expect, it } from "vitest";
import { JOBS, JOB_ORDER } from "./jobs";
import { SKILL_TREES } from "./skillTrees";

describe("skill tree data", () => {
  const nodes = Object.values(SKILL_TREES).flat();
  const nodeIds = new Set(nodes.map((node) => node.id));

  it("has unique node ids and valid prerequisite references", () => {
    expect(nodeIds.size).toBe(nodes.length);

    for (const node of nodes) {
      expect(node.jobId).toBe(node.id.split(".")[0]);
      for (const required of node.requires) {
        expect(nodeIds.has(required), `${node.id} requires missing node ${required}`).toBe(true);
      }
    }
  });

  it("defines mapped trees for every job", () => {
    for (const jobId of JOB_ORDER) {
      expect(SKILL_TREES[jobId]?.length, `${JOBS[jobId].name} tree`).toBeGreaterThan(0);
    }
  });

  it("keeps non-villager trees in branch-map layout", () => {
    for (const jobId of JOB_ORDER.filter((id) => id !== "villager")) {
      const tree = SKILL_TREES[jobId] ?? [];
      expect(tree.every((node) => node.layout), `${JOBS[jobId].name} has unmapped node`).toBe(true);
    }
  });

  it("has existing soul nodes for every soul unlock requirement", () => {
    for (const jobId of JOB_ORDER) {
      const unlock = JOBS[jobId].unlock;
      if (unlock.kind !== "soul") continue;

      for (const soulNodeId of unlock.soulNodes ?? []) {
        expect(nodeIds.has(soulNodeId), `${JOBS[jobId].name} missing soul ${soulNodeId}`).toBe(true);
      }
    }
  });
});
