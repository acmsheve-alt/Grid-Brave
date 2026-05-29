import { facilityExpMultiplier, facilityGoldMultiplier } from "../data/facilities";
import type { GlobalMultipliers, SaveData } from "../types";

export function computeEffectiveGlobalMultipliers(state: SaveData): GlobalMultipliers {
  const facilities = state.guild?.facilities ?? {
    trainingGround: 0,
    tavern: 0,
    warehouse: 0,
    arena: 0
  };

  return {
    ...state.globalMultipliers,
    exp: state.globalMultipliers.exp * facilityExpMultiplier(facilities.trainingGround),
    gold: state.globalMultipliers.gold * facilityGoldMultiplier(facilities.tavern)
  };
}
