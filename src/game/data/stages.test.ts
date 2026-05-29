import { describe, expect, it } from "vitest";
import { bossHp, goldReward, upgradeCost } from "./stages";
import { VILLAGER_TREE } from "./skillTrees";

describe("stage balance", () => {
  it("keeps ST.50 boss within first-hour DPS target for early combat jobs", () => {
    expect(bossHp("warrior", 50) / 30).toBeLessThan(1500);
  });

  it("keeps early upgrade costs from outpacing stage rewards too quickly", () => {
    expect(upgradeCost(10)).toBeLessThan(goldReward(50) * 8);
  });

  it("keeps villager trunk nodes cheap enough for steady ST100 progress", () => {
    const trunkNodes = VILLAGER_TREE.filter((node) => node.layout?.lane === "trunk");
    expect(Math.max(...trunkNodes.map((node) => node.cost))).toBeLessThanOrEqual(4);
    expect(trunkNodes.reduce((total, node) => total + node.cost, 0)).toBe(60);
  });
});
