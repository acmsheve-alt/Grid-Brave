import type { GuildState } from "../types";

export type FacilityId = keyof GuildState["facilities"];

export type FacilityDefinition = {
  id: FacilityId;
  name: string;
  description: string;
  baseCost: number;
  costGrowth: number;
};

export const FACILITIES: Record<FacilityId, FacilityDefinition> = {
  trainingGround: {
    id: "trainingGround",
    name: "訓練所",
    description: "全職業の経験値獲得UP",
    baseCost: 120,
    costGrowth: 1.75
  },
  tavern: {
    id: "tavern",
    name: "酒場",
    description: "全職業のゴールド獲得UP",
    baseCost: 160,
    costGrowth: 1.8
  },
  warehouse: {
    id: "warehouse",
    name: "倉庫",
    description: "オフライン報酬の上限UP",
    baseCost: 240,
    costGrowth: 1.9
  },
  arena: {
    id: "arena",
    name: "闘技場",
    description: "ボス制限時間UP",
    baseCost: 300,
    costGrowth: 2.0
  }
};

export function facilityCost(id: FacilityId, level: number): number {
  const facility = FACILITIES[id];
  return Math.floor(facility.baseCost * Math.pow(facility.costGrowth, level));
}

export function facilityEffectLabel(id: FacilityId, level: number): string {
  switch (id) {
    case "trainingGround":
      return `経験値 x${facilityExpMultiplier(level).toFixed(2)}`;
    case "tavern":
      return `ゴールド x${facilityGoldMultiplier(level).toFixed(2)}`;
    case "warehouse":
      return `オフライン上限 ${facilityOfflineHours(level)}時間`;
    case "arena":
      return `ボス制限 +${facilityBossTimeBonus(level)}秒`;
  }
}

export function facilityExpMultiplier(level: number): number {
  return 1 + level * 0.05;
}

export function facilityGoldMultiplier(level: number): number {
  return 1 + level * 0.05;
}

export function facilityOfflineHours(level: number): number {
  return 6 + level * 2;
}

export function facilityBossTimeBonus(level: number): number {
  return level * 2;
}
