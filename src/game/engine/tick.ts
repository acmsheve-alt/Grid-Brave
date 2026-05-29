import { facilityBossTimeBonus } from "../data/facilities";
import { SKILL_TREES } from "../data/skillTrees";
import { BOSS_TIME_LIMIT_SECONDS, bossHp, expReward, goldReward, mobHp, mobsRequired } from "../data/stages";
import type { GameEvent, JobState, SaveData, TickResult } from "../types";
import { computeEffectiveGlobalMultipliers } from "./global";
import { computeStats } from "./stats";

const MAX_DAMAGE_STEPS_PER_TICK = 240;
const AGGREGATE_AFTER_SECONDS = 5;

export function tickGame(state: SaveData, elapsedMs: number): TickResult {
  const elapsedSeconds = Math.max(0, elapsedMs / 1000);
  const next: SaveData = {
    ...state,
    savedAt: Date.now(),
    jobs: { ...state.jobs }
  };
  const events: GameEvent[] = [];
  let goldGained = 0;
  const cheer = advanceCheer(next.jobs.villager, elapsedSeconds);
  next.jobs.villager = cheer.job;
  const baseGlobalMultipliers = computeEffectiveGlobalMultipliers(state);
  const globalMultipliers = {
    ...baseGlobalMultipliers,
    attack: baseGlobalMultipliers.attack * cheer.attackMultiplier,
    speed: baseGlobalMultipliers.speed * cheer.speedMultiplier
  };
  const bossTimeLimit = BOSS_TIME_LIMIT_SECONDS + facilityBossTimeBonus(state.guild?.facilities?.arena ?? 0);

  for (const [jobId, job] of Object.entries(next.jobs)) {
    if (!job.unlocked) continue;
    const result = tickJob(job, globalMultipliers, elapsedSeconds, bossTimeLimit, state.skillTrees[job.jobId]?.purchased ?? []);
    next.jobs[jobId as keyof SaveData["jobs"]] = result.job;
    goldGained += result.gold;
    events.push(...result.events);
  }

  if (goldGained > 0) {
    next.gold += goldGained;
    next.totalGold += goldGained;
  }

  return { state: next, events };
}

function advanceCheer(input: JobState, elapsedSeconds: number): { job: JobState; attackMultiplier: number; speedMultiplier: number } {
  const job: JobState = {
    ...input,
    cheerInterval: input.cheerInterval ?? null,
    cheerDuration: input.cheerDuration ?? 0,
    cheerTimer: input.cheerTimer ?? 0,
    cheerActiveTimer: input.cheerActiveTimer ?? 0,
    cheerAttackMultiplier: input.cheerAttackMultiplier ?? 1,
    cheerSpeedMultiplier: input.cheerSpeedMultiplier ?? 1
  };

  if (!job.unlocked || job.cheerInterval === null || job.cheerDuration <= 0) {
    return { job, attackMultiplier: 1, speedMultiplier: 1 };
  }

  if (elapsedSeconds > AGGREGATE_AFTER_SECONDS) {
    const uptime = Math.min(1, job.cheerDuration / job.cheerInterval);
    job.cheerTimer = (job.cheerTimer + elapsedSeconds) % job.cheerInterval;
    job.cheerActiveTimer = job.cheerTimer < job.cheerDuration ? job.cheerDuration - job.cheerTimer : 0;
    return {
      job,
      attackMultiplier: 1 + (job.cheerAttackMultiplier - 1) * uptime,
      speedMultiplier: 1 + (job.cheerSpeedMultiplier - 1) * uptime
    };
  }

  job.cheerActiveTimer = Math.max(0, job.cheerActiveTimer - elapsedSeconds);
  job.cheerTimer += elapsedSeconds;
  while (job.cheerTimer >= job.cheerInterval) {
    job.cheerTimer -= job.cheerInterval;
    job.cheerActiveTimer = job.cheerDuration;
  }

  return {
    job,
    attackMultiplier: job.cheerActiveTimer > 0 ? job.cheerAttackMultiplier : 1,
    speedMultiplier: job.cheerActiveTimer > 0 ? job.cheerSpeedMultiplier : 1
  };
}

function tickJob(
  input: JobState,
  globalMultipliers: SaveData["globalMultipliers"],
  elapsedSeconds: number,
  bossTimeLimit: number,
  purchasedNodes: string[]
): { job: JobState; gold: number; events: GameEvent[] } {
  const job: JobState = {
    ...input,
    attackCount: input.attackCount ?? 0,
    lastDamage: input.lastDamage ?? 0,
    lastAttackKind: input.lastAttackKind ?? "normal",
    lastSkillRow: input.lastSkillRow ?? null,
    attackProgress: input.attackProgress ?? 0,
    gutsChance: input.gutsChance ?? 0,
    punchInterval: input.punchInterval ?? null,
    punchMultiplier: input.punchMultiplier ?? 1,
    punchTimer: input.punchTimer ?? 0,
    skillTimers: { ...(input.skillTimers ?? {}) },
    levels: { ...input.levels }
  };
  const events: GameEvent[] = [];
  let gold = 0;
  const stats = computeStats(job, globalMultipliers);
  const learnedSkills = combatSkillsFor(job.jobId, purchasedNodes);
  const currentEnemyMaxHp = job.mode === "boss" ? bossHp(job.jobId, job.stage) : mobHp(job.jobId, job.stage);
  job.enemyHp = Math.max(1, Math.min(job.enemyHp, currentEnemyMaxHp));

  if (job.mode === "boss") {
    job.bossTimer -= elapsedSeconds;
  }
  if (job.punchInterval !== null) {
    job.punchTimer += elapsedSeconds;
  }
  const skillUses = advanceCombatSkills(job, learnedSkills, elapsedSeconds);
  const baseAttackDamage = Math.max(1, stats.attack);

  if (elapsedSeconds > AGGREGATE_AFTER_SECONDS) {
    const skillDamage = skillUses.reduce((sum, use) => sum + baseAttackDamage * use.multiplier * use.count, 0);
    const result = applyDamage(
      job,
      aggregateDamage(job, stats.expectedDps * elapsedSeconds, baseAttackDamage) + skillDamage,
      globalMultipliers,
      events,
      bossTimeLimit,
      true
    );
    gold += result.gold;
    if (skillUses.length > 0) {
      const lastSkill = skillUses[skillUses.length - 1];
      job.attackCount += Math.min(skillUses.reduce((sum, use) => sum + use.count, 0), 12);
      job.lastDamage = Math.max(1, baseAttackDamage * lastSkill.multiplier);
      job.lastAttackKind = "skill";
      job.lastSkillRow = lastSkill.row;
    }
  } else {
    for (const skillUse of skillUses) {
      for (let count = 0; count < skillUse.count; count += 1) {
        job.attackCount += 1;
        job.lastDamage = Math.max(1, baseAttackDamage * skillUse.multiplier);
        job.lastAttackKind = "skill";
        job.lastSkillRow = skillUse.row;
        const result = applyDamage(job, job.lastDamage, globalMultipliers, events, bossTimeLimit, false);
        gold += result.gold;
        if (job.mode === "boss" && job.bossTimer <= 0) break;
      }
    }
    job.attackProgress += elapsedSeconds * Math.max(0.05, stats.speed);
    let attacks = Math.floor(job.attackProgress);
    job.attackProgress -= attacks;
    if (attacks > MAX_DAMAGE_STEPS_PER_TICK) {
      const result = applyDamage(job, stats.expectedDps * elapsedSeconds, globalMultipliers, events, bossTimeLimit, true);
      gold += result.gold;
      job.attackCount += Math.min(attacks, 12);
      job.lastDamage = Math.max(1, stats.attack * (1 + stats.critRate * (stats.critDamage - 1)));
      job.lastAttackKind = "normal";
      job.lastSkillRow = null;
      attacks = 0;
    }
    while (attacks > 0) {
      attacks -= 1;
      job.attackCount += 1;
      const attackDamage = consumeAttackDamage(job, baseAttackDamage, stats.critRate, stats.critDamage);
      job.lastDamage = attackDamage;
      const result = applyDamage(job, attackDamage, globalMultipliers, events, bossTimeLimit, false);
      gold += result.gold;
      if (job.mode === "boss" && job.bossTimer <= 0) break;
    }
  }

  if (job.mode === "boss" && job.bossTimer <= 0 && job.enemyHp > 0) {
    events.push({ type: "bossFailed", jobId: job.jobId, stage: job.stage });
    job.mode = "mob";
    job.mobsKilled = 0;
    job.bossTimer = bossTimeLimit;
    job.enemyHp = mobHp(job.jobId, job.stage);
  }

  return { job, gold, events };
}

type CombatSkill = {
  id: string;
  interval: number;
  multiplier: number;
  row: number;
};

type CombatSkillUse = CombatSkill & {
  count: number;
};

const SKILL_SPECS: Record<string, Omit<CombatSkill, "id">> = {
  skill_1: { interval: 12, multiplier: 2.4, row: 0 },
  skill_2: { interval: 18, multiplier: 3.8, row: 1 },
  skill_3: { interval: 24, multiplier: 5.2, row: 2 },
  skill_4: { interval: 34, multiplier: 7.5, row: 3 },
  special: { interval: 60, multiplier: 14, row: 4 }
};

function combatSkillsFor(jobId: JobState["jobId"], purchasedNodes: string[]): CombatSkill[] {
  const purchased = new Set(purchasedNodes);
  return (SKILL_TREES[jobId] ?? [])
    .filter((node) => node.type === "active" && purchased.has(node.id))
    .map((node) => {
      const key = node.id.split(".")[1];
      const spec = SKILL_SPECS[key];
      return spec ? { id: node.id, ...spec } : null;
    })
    .filter((skill): skill is CombatSkill => skill !== null);
}

function advanceCombatSkills(job: JobState, skills: CombatSkill[], elapsedSeconds: number): CombatSkillUse[] {
  const uses: CombatSkillUse[] = [];
  for (const skill of skills) {
    const timer = (job.skillTimers[skill.id] ?? 0) + elapsedSeconds;
    const count = Math.floor(timer / skill.interval);
    job.skillTimers[skill.id] = count > 0 ? timer - count * skill.interval : timer;
    if (count > 0) uses.push({ ...skill, count });
  }
  return uses;
}

function aggregateDamage(job: JobState, baseDamage: number, baseAttackDamage: number): number {
  if (job.punchInterval === null || job.punchMultiplier <= 1) return baseDamage;
  const skillUses = Math.floor(job.punchTimer / job.punchInterval);
  if (skillUses <= 0) return baseDamage;
  job.punchTimer -= skillUses * job.punchInterval;
  return baseDamage + baseAttackDamage * (job.punchMultiplier - 1) * skillUses;
}

function consumeAttackDamage(job: JobState, baseDamage: number, critRate: number, critDamage: number): number {
  let damage = baseDamage;
  job.lastAttackKind = "normal";
  job.lastSkillRow = null;
  const critical = Math.random() < critRate;
  if (critical) {
    damage *= critDamage;
    job.lastAttackKind = "crit";
  }
  if (job.punchInterval !== null && job.punchTimer >= job.punchInterval) {
    damage *= job.punchMultiplier;
    job.punchTimer = 0;
    if (!critical) job.lastAttackKind = "punch";
  }
  if (job.mode === "mob" && job.gutsChance > 0) {
    const threshold = mobHp(job.jobId, job.stage) * 0.3;
    if (job.enemyHp <= threshold && Math.random() < job.gutsChance) {
      damage = Math.max(damage, job.enemyHp);
      job.lastAttackKind = "guts";
    }
  }
  return damage;
}

function applyDamage(
  job: JobState,
  damage: number,
  globalMultipliers: SaveData["globalMultipliers"],
  events: GameEvent[],
  bossTimeLimit: number,
  carryOverkill: boolean
): { gold: number } {
  let remainingDamage = damage;
  let steps = 0;
  let gold = 0;

  while (remainingDamage > 0 && steps < MAX_DAMAGE_STEPS_PER_TICK) {
    steps += 1;
    if (remainingDamage < job.enemyHp) {
      job.enemyHp -= remainingDamage;
      break;
    }

    remainingDamage -= job.enemyHp;

    if (job.mode === "boss") {
      job.bossCurrency += 1;
      job.stage += 1;
      job.mode = "mob";
      job.mobsKilled = 0;
      job.bossTimer = bossTimeLimit;
      job.enemyHp = mobHp(job.jobId, job.stage);
      job.attackProgress = 0;
      events.push({ type: "bossKilled", jobId: job.jobId, stage: job.stage - 1 });
      if (!carryOverkill) break;
      continue;
    }

    const exp = Math.floor(expReward(job.stage) * globalMultipliers.exp);
    const earnedGold = Math.floor(goldReward(job.stage) * globalMultipliers.gold);
    job.exp += exp;
    gold += earnedGold;
    job.mobsKilled += 1;
    events.push({ type: "mobKilled", jobId: job.jobId, exp, gold: earnedGold });

    if (job.mobsKilled >= mobsRequired(job.jobId, job.stage)) {
      job.mode = "boss";
      job.bossTimer = bossTimeLimit;
      job.enemyHp = bossHp(job.jobId, job.stage);
      job.attackProgress = 0;
      break;
    }

    job.enemyHp = mobHp(job.jobId, job.stage);
    if (!carryOverkill) break;
  }

  return { gold };
}
