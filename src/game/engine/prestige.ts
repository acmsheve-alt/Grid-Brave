import { BOSS_TIME_LIMIT_SECONDS, mobHp } from "../data/stages";
import type { JobId, PrestigeSlot, SaveData } from "../types";

export type PrestigeRoll = PrestigeSlot;

export function canPrestige(state: SaveData, jobId: JobId): boolean {
  const job = state.jobs[jobId];
  if (!job.unlocked || job.stage < 50) return false;
  return job.prestige.count === 0 || state.gold >= prestigeBookCost(job.prestige.count);
}

export function prestigeBookCost(prestigeCount: number): number {
  if (prestigeCount <= 0) return 0;
  return Math.floor(2500 * Math.pow(2.1, prestigeCount - 1));
}

export function performPrestige(state: SaveData, jobId: JobId, random = Math.random): { ok: boolean; state: SaveData; roll?: PrestigeRoll; message?: string } {
  const job = state.jobs[jobId];
  if (!job.unlocked) return { ok: false, state, message: "未解放の職業です" };
  if (job.stage < 50) return { ok: false, state, message: "ステージ50到達で転生できます" };

  const cost = prestigeBookCost(job.prestige.count);
  if (state.gold < cost) return { ok: false, state, message: "転生の書を買うゴールドが足りません" };

  const roll = rollPrestige(random);
  const resetJob = {
    ...job,
    stage: 1,
    exp: 0,
    mobsKilled: 0,
    mode: "mob" as const,
    enemyHp: mobHp(jobId, 1),
    bossTimer: BOSS_TIME_LIMIT_SECONDS,
    attackProgress: 0,
    attackCount: 0,
    lastDamage: 0,
    lastAttackKind: "normal" as const,
    lastSkillRow: null,
    punchTimer: 0,
    skillTimers: {},
    levels: {
      attack: 0,
      speed: 0,
      critRate: 0,
      critDamage: 0
    },
    prestige: {
      ...job.prestige,
      count: job.prestige.count + 1
    }
  };

  return {
    ok: true,
    roll,
    state: {
      ...state,
      gold: state.gold - cost,
      jobs: {
        ...state.jobs,
        [jobId]: resetJob
      }
    }
  };
}

export function equipPrestigeSlot(state: SaveData, jobId: JobId, slotIndex: number, roll: PrestigeRoll): SaveData {
  const job = state.jobs[jobId];
  const slots = [...job.prestige.slots];
  slots[slotIndex] = roll;
  return {
    ...state,
    jobs: {
      ...state.jobs,
      [jobId]: {
        ...job,
        prestige: {
          ...job.prestige,
          slots
        }
      }
    }
  };
}

function rollPrestige(random: () => number): PrestigeRoll {
  const rarity = rollRarity(random());
  const stat = ["attack", "speed", "critRate", "critDamage"][Math.floor(random() * 4)] as "attack" | "speed" | "critRate" | "critDamage";
  const id = `prestige-${Date.now()}-${Math.floor(random() * 100000)}`;

  if (rarity >= 4) {
    const attack = randRange(random, rarity === 5 ? 1.15 : 1.03, rarity === 5 ? 1.25 : 1.08);
    const speed = randRange(random, rarity === 5 ? 1.15 : 1.03, rarity === 5 ? 1.25 : 1.08);
    return {
      id,
      rarity,
      label: `全ステ強化 ${stars(rarity)}`,
      multipliers: { attack, speed },
      additions: {
        critRate: randRange(random, rarity === 5 ? 0.03 : 0.01, rarity === 5 ? 0.05 : 0.02),
        critDamage: randRange(random, rarity === 5 ? 0.15 : 0.05, rarity === 5 ? 0.25 : 0.1)
      }
    };
  }

  const lowRarity = rarity as 1 | 2 | 3;
  const rangesByRarity: Record<1 | 2 | 3, { mult: [number, number]; critRate: [number, number]; critDamage: [number, number] }> = {
    1: { mult: [1.01, 1.05], critRate: [0.005, 0.015], critDamage: [0.05, 0.1] },
    2: { mult: [1.04, 1.09], critRate: [0.01, 0.025], critDamage: [0.08, 0.15] },
    3: { mult: [1.08, 1.15], critRate: [0.02, 0.03], critDamage: [0.12, 0.2] }
  };
  const ranges = rangesByRarity[lowRarity];

  if (stat === "attack" || stat === "speed") {
    return {
      id,
      rarity,
      label: `${stat === "attack" ? "攻撃力" : "攻撃速度"}UP ${stars(rarity)}`,
      multipliers: { [stat]: randRange(random, ranges.mult[0], ranges.mult[1]) },
      additions: {}
    };
  }

  return {
    id,
    rarity,
    label: `${stat === "critRate" ? "クリ率" : "クリダメ"}UP ${stars(rarity)}`,
    multipliers: {},
    additions: {
      [stat]: randRange(random, ranges[stat][0], ranges[stat][1])
    }
  };
}

function rollRarity(value: number): 1 | 2 | 3 | 4 | 5 {
  if (value < 0.001) return 5;
  if (value < 0.03) return 4;
  if (value < 0.15) return 3;
  if (value < 0.4) return 2;
  return 1;
}

function randRange(random: () => number, min: number, max: number): number {
  return min + (max - min) * random();
}

function stars(rarity: number): string {
  return "★".repeat(rarity);
}
