import { JOBS } from "../data/jobs";
import { facilityCost, type FacilityId } from "../data/facilities";
import { upgradeCost } from "../data/stages";
import { SKILL_TREES } from "../data/skillTrees";
import type { JobId, SaveData, SkillNode, StatId } from "../types";

export type ActionResult = {
  state: SaveData;
  ok: boolean;
  message?: string;
};

export function upgradeStat(state: SaveData, jobId: JobId, stat: StatId): ActionResult {
  const job = state.jobs[jobId];
  if (!job.unlocked) return fail(state, "未解放の職業です");

  const cost = upgradeCost(job.levels[stat]);
  if (job.exp < cost) return fail(state, "経験値が足りません");

  return {
    ok: true,
    state: {
      ...state,
      jobs: {
        ...state.jobs,
        [jobId]: {
          ...job,
          exp: job.exp - cost,
          levels: {
            ...job.levels,
            [stat]: job.levels[stat] + 1
          }
        }
      }
    }
  };
}

export function hireJob(state: SaveData, jobId: JobId): ActionResult {
  const def = JOBS[jobId];
  const cost = def.unlock.goldCost;
  if (def.unlock.kind !== "gold" || cost === undefined) return fail(state, "ゴールド雇用対象ではありません");
  if (state.jobs[jobId].unlocked) return fail(state, "すでに雇用済みです");
  if (state.gold < cost) return fail(state, "ゴールドが足りません");

  return {
    ok: true,
    state: {
      ...state,
      gold: state.gold - cost,
      jobs: {
        ...state.jobs,
        [jobId]: {
          ...state.jobs[jobId],
          unlocked: true
        }
      }
    }
  };
}

export function upgradeFacility(state: SaveData, facilityId: FacilityId): ActionResult {
  const guild = state.guild ?? {
    autoAllocateExp: false,
    facilities: {
      trainingGround: 0,
      tavern: 0,
      warehouse: 0,
      arena: 0
    }
  };
  const level = guild.facilities[facilityId] ?? 0;
  const cost = facilityCost(facilityId, level);
  if (state.gold < cost) return fail(state, "ゴールドが足りません");

  return {
    ok: true,
    state: {
      ...state,
      gold: state.gold - cost,
      guild: {
        ...guild,
        facilities: {
          ...guild.facilities,
          [facilityId]: level + 1
        }
      }
    }
  };
}

export function toggleAutoAllocateExp(state: SaveData): ActionResult {
  return {
    ok: true,
    state: {
      ...state,
      guild: {
        ...state.guild,
        autoAllocateExp: !state.guild.autoAllocateExp
      }
    }
  };
}

export function autoAllocateExp(state: SaveData): SaveData {
  if (!state.guild.autoAllocateExp) return state;

  const jobs = { ...state.jobs };
  let changed = false;

  for (const jobId of Object.keys(jobs) as JobId[]) {
    const job = jobs[jobId];
    if (!job.unlocked) continue;

    let exp = job.exp;
    const levels = { ...job.levels };

    for (let guard = 0; guard < 1000; guard += 1) {
      const nextStat = (Object.keys(levels) as StatId[])
        .map((stat) => ({ stat, cost: upgradeCost(levels[stat]) }))
        .sort((a, b) => a.cost - b.cost)[0];

      if (!nextStat || exp < nextStat.cost) break;
      exp -= nextStat.cost;
      levels[nextStat.stat] += 1;
      changed = true;
    }

    jobs[jobId] = {
      ...job,
      exp,
      levels
    };
  }

  return changed ? { ...state, jobs } : state;
}

export function buySkillNode(state: SaveData, nodeId: string, selectedJob?: JobId): ActionResult {
  const node = findNode(nodeId);
  if (!node) return fail(state, "ノードが見つかりません");

  const job = state.jobs[node.jobId];
  const tree = state.skillTrees[node.jobId];
  if (!job.unlocked) return fail(state, "未解放の職業です");
  if (tree.purchased.includes(node.id)) return fail(state, "取得済みです");
  if (!node.requires.every((required) => tree.purchased.includes(required))) return fail(state, "前提ノードが未取得です");
  if (job.bossCurrency < node.cost) return fail(state, "ボス通貨が足りません");

  const baseState: SaveData = {
    ...state,
    jobs: {
      ...state.jobs,
      [node.jobId]: {
        ...job,
        bossCurrency: job.bossCurrency - node.cost
      }
    },
    skillTrees: {
      ...state.skillTrees,
      [node.jobId]: {
        ...tree,
        purchased: [...tree.purchased, node.id]
      }
    }
  };

  const result = applySkillEffect(baseState, node, selectedJob);
  return result.ok ? { ...result, state: unlockSoulJobs(result.state) } : result;
}

function applySkillEffect(state: SaveData, node: SkillNode, selectedJob?: JobId): ActionResult {
  const job = state.jobs[node.jobId];

  switch (node.effect.kind) {
    case "statMultiplier":
      return {
        ok: true,
        state: {
          ...state,
          jobs: {
            ...state.jobs,
            [node.jobId]: {
              ...job,
              treeMultipliers: {
                ...job.treeMultipliers,
                [node.effect.stat]: job.treeMultipliers[node.effect.stat] * node.effect.multiplier
              }
            }
          }
        }
      };
    case "globalMultiplier":
      return {
        ok: true,
        state: {
          ...state,
          globalMultipliers: {
            ...state.globalMultipliers,
            [node.effect.stat]: state.globalMultipliers[node.effect.stat] * node.effect.multiplier
          }
        }
      };
    case "jobUnlock": {
      if (!selectedJob || !node.effect.options.includes(selectedJob)) return fail(state, "解放する職業を選んでください");
      const previousSelections = Object.values(state.skillTrees[node.jobId].selections);
      if (previousSelections.includes(selectedJob)) return fail(state, "その職業は選択済みです");
      return {
        ok: true,
        state: {
          ...state,
          jobs: {
            ...state.jobs,
            [selectedJob]: {
              ...state.jobs[selectedJob],
              unlocked: true
            }
          },
          skillTrees: {
            ...state.skillTrees,
            [node.jobId]: {
              ...state.skillTrees[node.jobId],
              selections: {
                ...state.skillTrees[node.jobId].selections,
                [node.id]: selectedJob
              }
            }
          }
        }
      };
    }
    case "flag":
      return applyFlagEffect(state, node);
    default:
      return { ok: true, state };
  }
}

function applyFlagEffect(state: SaveData, node: SkillNode): ActionResult {
  const job = state.jobs[node.jobId];
  if (node.effect.kind !== "flag") return { ok: true, state };

  const updates = (() => {
    switch (node.effect.flag) {
      case "guts_10":
        return { gutsChance: 0.1 };
      case "guts_15":
        return { gutsChance: 0.15 };
      case "guts_20":
        return { gutsChance: 0.2 };
      case "guts_25":
        return { gutsChance: 0.25 };
      case "punch_10x5":
        return { punchInterval: 10, punchMultiplier: 5, punchTimer: 0 };
      case "punch_10x7":
        return { punchInterval: 10, punchMultiplier: 7 };
      case "punch_8x7":
        return { punchInterval: 8, punchMultiplier: 7 };
      case "punch_7x8":
        return { punchInterval: 7, punchMultiplier: 8 };
      case "cheer_30_5_110":
        return { cheerInterval: 30, cheerDuration: 5, cheerTimer: 0, cheerActiveTimer: 0, cheerAttackMultiplier: 1.1, cheerSpeedMultiplier: 1 };
      case "cheer_30_7_110":
        return { cheerInterval: 30, cheerDuration: 7, cheerAttackMultiplier: 1.1, cheerSpeedMultiplier: 1 };
      case "cheer_30_7_115":
        return { cheerInterval: 30, cheerDuration: 7, cheerAttackMultiplier: 1.15, cheerSpeedMultiplier: 1 };
      case "cheer_30_7_115_105":
        return { cheerInterval: 30, cheerDuration: 7, cheerAttackMultiplier: 1.15, cheerSpeedMultiplier: 1.05 };
      case "cheer_25_8_115_105":
        return { cheerInterval: 25, cheerDuration: 8, cheerAttackMultiplier: 1.15, cheerSpeedMultiplier: 1.05 };
      default:
        return {};
    }
  })();

  return {
    ok: true,
    state: {
      ...state,
      jobs: {
        ...state.jobs,
        [node.jobId]: {
          ...job,
          ...updates
        }
      }
    }
  };
}

function findNode(nodeId: string): SkillNode | undefined {
  return Object.values(SKILL_TREES)
    .flat()
    .find((node) => node.id === nodeId);
}

function unlockSoulJobs(state: SaveData): SaveData {
  const purchased = new Set(Object.values(state.skillTrees).flatMap((tree) => tree.purchased));
  const updates: Partial<SaveData["jobs"]> = {};

  for (const [jobId, definition] of Object.entries(JOBS) as Array<[JobId, (typeof JOBS)[JobId]]>) {
    if (definition.unlock.kind !== "soul" || state.jobs[jobId].unlocked) continue;
    const requirements = definition.unlock.soulNodes ?? [];
    if (requirements.length > 0 && requirements.every((nodeId) => purchased.has(nodeId))) {
      updates[jobId] = {
        ...state.jobs[jobId],
        unlocked: true
      };
    }
  }

  if (Object.keys(updates).length === 0) return state;
  return {
    ...state,
    jobs: {
      ...state.jobs,
      ...updates
    }
  };
}

function fail(state: SaveData, message: string): ActionResult {
  return { ok: false, state, message };
}
