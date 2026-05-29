export type JobId =
  | "villager"
  | "warrior"
  | "mage"
  | "priest"
  | "archer"
  | "martialArtist"
  | "merchant"
  | "knight"
  | "thief"
  | "blacksmith"
  | "magicSwordsman"
  | "bard"
  | "exHero"
  | "automatonist"
  | "idol"
  | "cook"
  | "graffitiArtist"
  | "paladin"
  | "dragoon"
  | "inkFlorist"
  | "dancer"
  | "pugilist"
  | "clown"
  | "sage"
  | "ninja"
  | "dreamEater"
  | "puppeteer"
  | "warGod"
  | "starChild"
  | "freeloader";

export type JobType = "combat" | "support" | "production";
export type BattleMode = "mob" | "boss";
export type StatId = "attack" | "speed" | "critRate" | "critDamage";

export type JobDefinition = {
  id: JobId;
  name: string;
  tier: 0 | 1 | 2;
  type: JobType;
  icon: string;
  color: string;
  description: string;
  unlock: {
    kind: "starter" | "villagerTree" | "gold" | "soul";
    goldCost?: number;
    soulNodes?: string[];
  };
  initialStats: {
    attack: number;
    speed: number;
    critRate: number;
    critDamage: number;
  };
  growth: {
    attack: number;
    speed: number;
    critRate: number;
    critDamage: number;
  };
  dpsRatio: number;
};

export type StatLevels = Record<StatId, number>;

export type PrestigeSlot = {
  id: string;
  rarity: 1 | 2 | 3 | 4 | 5;
  label: string;
  multipliers: Partial<Record<"attack" | "speed", number>>;
  additions: Partial<Record<"critRate" | "critDamage", number>>;
};

export type JobState = {
  jobId: JobId;
  unlocked: boolean;
  stage: number;
  exp: number;
  bossCurrency: number;
  mobsKilled: number;
  mode: BattleMode;
  enemyHp: number;
  bossTimer: number;
  attackProgress: number;
  attackCount: number;
  lastDamage: number;
  lastAttackKind: "normal" | "crit" | "punch" | "guts" | "skill";
  lastSkillRow: number | null;
  gutsChance: number;
  punchInterval: number | null;
  punchMultiplier: number;
  punchTimer: number;
  cheerInterval: number | null;
  cheerDuration: number;
  cheerTimer: number;
  cheerActiveTimer: number;
  cheerAttackMultiplier: number;
  cheerSpeedMultiplier: number;
  skillTimers: Record<string, number>;
  levels: StatLevels;
  treeMultipliers: {
    attack: number;
    speed: number;
  };
  treeAdditions: {
    critRate: number;
    critDamage: number;
  };
  prestige: {
    count: number;
    slots: Array<PrestigeSlot | null>;
  };
};

export type GlobalMultipliers = {
  exp: number;
  gold: number;
  attack: number;
  speed: number;
};

export type SkillNodeType =
  | "statMultiplier"
  | "globalMultiplier"
  | "jobUnlock"
  | "passive"
  | "active"
  | "soul";

export type SkillNode = {
  id: string;
  jobId: JobId;
  name: string;
  description: string;
  type: SkillNodeType;
  cost: number;
  requires: string[];
  layout?: {
    lane: "trunk" | "left" | "right";
    row: number;
    group?: string;
  };
  effect:
    | { kind: "statMultiplier"; stat: "attack" | "speed"; multiplier: number }
    | { kind: "globalMultiplier"; stat: keyof GlobalMultipliers; multiplier: number }
    | { kind: "jobUnlock"; options: JobId[] }
    | { kind: "flag"; flag: string }
    | { kind: "none" };
};

export type SkillTreeState = {
  purchased: string[];
  selections: Record<string, JobId>;
};

export type GuildState = {
  autoAllocateExp: boolean;
  facilities: {
    trainingGround: number;
    tavern: number;
    warehouse: number;
    arena: number;
  };
};

export type SaveData = {
  version: number;
  savedAt: number;
  gold: number;
  totalGold: number;
  jobs: Record<JobId, JobState>;
  skillTrees: Record<JobId, SkillTreeState>;
  globalMultipliers: GlobalMultipliers;
  guild: GuildState;
};

export type TickResult = {
  state: SaveData;
  events: GameEvent[];
};

export type GameEvent =
  | { type: "mobKilled"; jobId: JobId; exp: number; gold: number }
  | { type: "bossKilled"; jobId: JobId; stage: number }
  | { type: "bossFailed"; jobId: JobId; stage: number };
