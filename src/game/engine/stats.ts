import { JOBS } from "../data/jobs";
import type { GlobalMultipliers, JobState, StatId } from "../types";

export type ComputedStats = {
  attack: number;
  speed: number;
  critRate: number;
  critDamage: number;
  expectedDps: number;
};

const CRIT_RATE_CAP = 0.8;

export function computeStats(job: JobState, global: GlobalMultipliers): ComputedStats {
  const def = JOBS[job.jobId];
  const attackBase = def.initialStats.attack + job.levels.attack * def.growth.attack;
  const speedBase = def.initialStats.speed + job.levels.speed * def.growth.speed;
  const critRateBase = def.initialStats.critRate + job.levels.critRate * def.growth.critRate;
  const critDamageBase = def.initialStats.critDamage + job.levels.critDamage * def.growth.critDamage;

  const prestigeAttack = product(job.prestige.slots.map((slot) => slot?.multipliers.attack ?? 1));
  const prestigeSpeed = product(job.prestige.slots.map((slot) => slot?.multipliers.speed ?? 1));
  const prestigeCritRate = sum(job.prestige.slots.map((slot) => slot?.additions.critRate ?? 0));
  const prestigeCritDamage = sum(job.prestige.slots.map((slot) => slot?.additions.critDamage ?? 0));

  const attack = attackBase * job.treeMultipliers.attack * global.attack * prestigeAttack;
  const speed = speedBase * job.treeMultipliers.speed * global.speed * prestigeSpeed;
  const critRate = Math.min(CRIT_RATE_CAP, critRateBase + job.treeAdditions.critRate + prestigeCritRate);
  const critDamage = critDamageBase + job.treeAdditions.critDamage + prestigeCritDamage;
  const expectedDps = attack * speed * (1 + critRate * (critDamage - 1));

  return { attack, speed, critRate, critDamage, expectedDps };
}

export function statValue(job: JobState, global: GlobalMultipliers, stat: StatId): number {
  return computeStats(job, global)[stat];
}

function product(values: number[]): number {
  return values.reduce((acc, value) => acc * value, 1);
}

function sum(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}
