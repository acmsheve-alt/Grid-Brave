import { describe, expect, it } from "vitest";
import { autoAllocateExp, buySkillNode, toggleAutoAllocateExp, upgradeFacility } from "./actions";
import { createInitialSave } from "./initialState";

describe("skill actions", () => {
  it("unlocks an upper job when both soul nodes are purchased", () => {
    let save = createInitialSave(0);
    save.jobs.warrior = { ...save.jobs.warrior, unlocked: true, bossCurrency: 20 };
    save.jobs.priest = { ...save.jobs.priest, unlocked: true, bossCurrency: 20 };
    save.skillTrees.warrior.purchased = ["warrior.atk_1", "warrior.spd_1", "warrior.atk_2", "warrior.atk_3"];
    save.skillTrees.priest.purchased = ["priest.global_exp_1", "priest.spd_1", "priest.global_exp_2", "priest.global_spd_1"];

    let result = buySkillNode(save, "warrior.knight_soul");
    expect(result.ok).toBe(true);
    expect(result.state.jobs.knight.unlocked).toBe(false);

    result = buySkillNode(result.state, "priest.knight_soul");
    expect(result.ok).toBe(true);
    expect(result.state.jobs.knight.unlocked).toBe(true);
  });

  it("upgrades guild facilities with gold", () => {
    const save = createInitialSave(0);
    save.gold = 1000;
    const result = upgradeFacility(save, "trainingGround");
    expect(result.ok).toBe(true);
    expect(result.state.guild.facilities.trainingGround).toBe(1);
    expect(result.state.gold).toBeLessThan(1000);
  });

  it("automatically spends job exp on the cheapest stat when enabled", () => {
    const save = createInitialSave(0);
    save.jobs.villager.exp = 120;

    const enabled = toggleAutoAllocateExp(save).state;
    const result = autoAllocateExp(enabled);

    expect(result.jobs.villager.exp).toBe(20);
    expect(result.jobs.villager.levels.attack).toBe(1);
    expect(result.jobs.villager.levels.speed).toBe(1);
    expect(result.jobs.villager.levels.critRate).toBe(0);
    expect(result.jobs.villager.levels.critDamage).toBe(0);
  });
});
