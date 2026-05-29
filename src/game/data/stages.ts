import type { JobId } from "../types";

export const BOSS_TIME_LIMIT_SECONDS = 30;
export const DEFAULT_MOBS_PER_STAGE = 50;
export const BASE_MOB_HP = 20;
// First DPS jobs should be able to push ST.50 in roughly the first hour.
// Keep the early prestige wall visible without making growth collapse too soon.
export const HP_GROWTH = 1.1;
export const REWARD_GROWTH = 1.09;
export const UPGRADE_COST_GROWTH = 1.24;

const VILLAGER_TUTORIAL: Record<number, { mobs: number; mobHp: number; bossHp: number }> = {
  1: { mobs: 10, mobHp: 5, bossHp: 30 },
  2: { mobs: 20, mobHp: 10, bossHp: 60 },
  3: { mobs: 30, mobHp: 15, bossHp: 100 },
  4: { mobs: 40, mobHp: 18, bossHp: 200 },
  5: { mobs: 50, mobHp: 20, bossHp: 400 }
};

export function mobsRequired(jobId: JobId, stage: number): number {
  if (jobId === "villager" && VILLAGER_TUTORIAL[stage]) {
    return VILLAGER_TUTORIAL[stage].mobs;
  }
  return DEFAULT_MOBS_PER_STAGE;
}

export function mobHp(jobId: JobId, stage: number): number {
  if (jobId === "villager" && VILLAGER_TUTORIAL[stage]) {
    return VILLAGER_TUTORIAL[stage].mobHp;
  }
  return Math.floor(BASE_MOB_HP * Math.pow(HP_GROWTH, Math.max(0, stage - 1)));
}

export function bossHp(jobId: JobId, stage: number): number {
  if (jobId === "villager" && VILLAGER_TUTORIAL[stage]) {
    return VILLAGER_TUTORIAL[stage].bossHp;
  }
  return mobHp(jobId, stage) * 20;
}

export function expReward(stage: number): number {
  return Math.floor(10 * Math.pow(REWARD_GROWTH, Math.max(0, stage - 1)));
}

export function goldReward(stage: number): number {
  return Math.floor(5 * Math.pow(REWARD_GROWTH, Math.max(0, stage - 1)));
}

export function upgradeCost(level: number): number {
  return Math.floor(50 * Math.pow(UPGRADE_COST_GROWTH, level));
}
