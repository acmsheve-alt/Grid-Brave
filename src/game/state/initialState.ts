import { JOBS, JOB_ORDER } from "../data/jobs";
import { BOSS_TIME_LIMIT_SECONDS, mobHp } from "../data/stages";
import type { JobId, JobState, SaveData, SkillTreeState } from "../types";

export const SAVE_VERSION = 1;

export function createInitialSave(now = Date.now()): SaveData {
  const jobs = Object.fromEntries(JOB_ORDER.map((jobId) => [jobId, createInitialJobState(jobId)])) as SaveData["jobs"];

  return {
    version: SAVE_VERSION,
    savedAt: now,
    gold: 0,
    totalGold: 0,
    jobs,
    skillTrees: Object.fromEntries(JOB_ORDER.map((jobId) => [jobId, createInitialSkillTreeState()])) as SaveData["skillTrees"],
    globalMultipliers: {
      exp: 1,
      gold: 1,
      attack: 1,
      speed: 1
    },
    guild: {
      autoAllocateExp: false,
      facilities: {
        trainingGround: 0,
        tavern: 0,
        warehouse: 0,
        arena: 0
      }
    }
  };
}

export function createInitialJobState(jobId: JobId): JobState {
  return {
    jobId,
    unlocked: JOBS[jobId].unlock.kind === "starter",
    stage: 1,
    exp: 0,
    bossCurrency: 0,
    mobsKilled: 0,
    mode: "mob",
    enemyHp: mobHp(jobId, 1),
    bossTimer: BOSS_TIME_LIMIT_SECONDS,
    attackProgress: 0,
    attackCount: 0,
    lastDamage: 0,
    lastAttackKind: "normal",
    lastSkillRow: null,
    gutsChance: 0,
    punchInterval: null,
    punchMultiplier: 1,
    punchTimer: 0,
    cheerInterval: null,
    cheerDuration: 0,
    cheerTimer: 0,
    cheerActiveTimer: 0,
    cheerAttackMultiplier: 1,
    cheerSpeedMultiplier: 1,
    skillTimers: {},
    levels: {
      attack: 0,
      speed: 0,
      critRate: 0,
      critDamage: 0
    },
    treeMultipliers: {
      attack: 1,
      speed: 1
    },
    treeAdditions: {
      critRate: 0,
      critDamage: 0
    },
    prestige: {
      count: 0,
      slots: [null, null, null]
    }
  };
}

function createInitialSkillTreeState(): SkillTreeState {
  return {
    purchased: [],
    selections: {}
  };
}
