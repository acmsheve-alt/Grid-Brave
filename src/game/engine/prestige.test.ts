import { describe, expect, it } from "vitest";
import { equipPrestigeSlot, performPrestige } from "./prestige";
import { createInitialSave } from "../state/initialState";

describe("prestige", () => {
  it("resets a stage 50 job and equips the rolled result", () => {
    const save = createInitialSave(0);
    save.jobs.villager = {
      ...save.jobs.villager,
      stage: 50,
      exp: 1234,
      levels: { attack: 4, speed: 3, critRate: 2, critDamage: 1 }
    };

    const result = performPrestige(save, "villager", () => 0.5);
    expect(result.ok).toBe(true);
    expect(result.state.jobs.villager.stage).toBe(1);
    expect(result.state.jobs.villager.exp).toBe(0);
    expect(result.state.jobs.villager.prestige.count).toBe(1);
    expect(result.roll).toBeDefined();

    const equipped = equipPrestigeSlot(result.state, "villager", 0, result.roll!);
    expect(equipped.jobs.villager.prestige.slots[0]?.id).toBe(result.roll!.id);
  });
});
