import { describe, expect, it } from "vitest";
import { tickGame } from "./tick";
import { createInitialSave } from "../state/initialState";
import { bossHp, mobHp } from "../data/stages";

describe("tickGame", () => {
  it("keeps boss currency fixed at 1 per boss clear", () => {
    const save = createInitialSave(0);
    const villager = save.jobs.villager;
    save.jobs.villager = {
      ...villager,
      mode: "boss",
      enemyHp: 1,
      levels: { attack: 50, speed: 20, critRate: 0, critDamage: 0 }
    };

    const result = tickGame(save, 1000).state;
    expect(result.jobs.villager.bossCurrency).toBe(1);
    expect(result.jobs.villager.stage).toBe(2);
  });

  it("applies active punch damage on the next synced attack", () => {
    const save = createInitialSave(0);
    const villager = save.jobs.villager;
    save.jobs.villager = {
      ...villager,
      enemyHp: 100,
      punchInterval: 1,
      punchMultiplier: 5,
      punchTimer: 1,
      levels: { attack: 0, speed: 10, critRate: 0, critDamage: 0 }
    };

    const result = tickGame(save, 1000).state.jobs.villager;
    expect(result.attackCount).toBe(1);
    expect(result.lastDamage).toBeGreaterThanOrEqual(15);
    expect(result.enemyHp).toBeLessThan(85);
  });

  it("rolls critical damage per synced attack", () => {
    const originalRandom = Math.random;
    Math.random = () => 0;

    try {
      const save = createInitialSave(0);
      save.jobs.warrior = {
        ...save.jobs.warrior,
        unlocked: true,
        enemyHp: 100,
        levels: { attack: 0, speed: 0, critRate: 0, critDamage: 0 }
      };

      const result = tickGame(save, 1000).state.jobs.warrior;
      expect(result.lastAttackKind).toBe("crit");
      expect(result.lastDamage).toBe(16);
    } finally {
      Math.random = originalRandom;
    }
  });

  it("does not carry online overkill damage through mob rush enemies", () => {
    const save = createInitialSave(0);
    save.jobs.warrior = {
      ...save.jobs.warrior,
      unlocked: true,
      enemyHp: 1,
      levels: { attack: 20, speed: 0, critRate: 0, critDamage: 0 }
    };

    const result = tickGame(save, 1000).state.jobs.warrior;
    expect(result.mobsKilled).toBe(1);
    expect(result.enemyHp).toBe(mobHp("warrior", 1));
  });

  it("applies villager cheer as a temporary global combat buff", () => {
    const save = createInitialSave(0);
    save.jobs.warrior = {
      ...save.jobs.warrior,
      unlocked: true,
      enemyHp: 100
    };
    save.jobs.villager = {
      ...save.jobs.villager,
      cheerInterval: 1,
      cheerDuration: 1,
      cheerTimer: 1,
      cheerAttackMultiplier: 2,
      cheerSpeedMultiplier: 1
    };

    const result = tickGame(save, 1000).state.jobs.warrior;
    expect(result.lastDamage).toBeGreaterThanOrEqual(16);
  });

  it("fires learned active skills as timed combat damage", () => {
    const save = createInitialSave(0);
    save.jobs.mage = {
      ...save.jobs.mage,
      unlocked: true,
      enemyHp: 100,
      skillTimers: { "mage.skill_1": 11.5 },
      levels: { attack: 0, speed: 0, critRate: 0, critDamage: 0 }
    };
    save.skillTrees.mage.purchased = ["mage.atk_1", "mage.skill_1"];

    const result = tickGame(save, 1000).state.jobs.mage;
    expect(result.lastAttackKind).toBe("skill");
    expect(result.lastSkillRow).toBe(0);
    expect(result.lastDamage).toBeGreaterThanOrEqual(24);
    expect(result.enemyHp).toBeLessThan(76);
  });

  it("clamps saved enemies down to the current balance curve", () => {
    const save = createInitialSave(0);
    save.jobs.warrior = {
      ...save.jobs.warrior,
      unlocked: true,
      stage: 50,
      mode: "boss",
      enemyHp: 9999999
    };

    const result = tickGame(save, 0).state.jobs.warrior;
    expect(result.enemyHp).toBe(bossHp("warrior", 50));
  });
});
