import type { JobId, SkillNode } from "../types";

const trunk = (row: number) => ({ lane: "trunk" as const, row, group: "幹" });
const left = (row: number, group: string) => ({ lane: "left" as const, row, group });
const right = (row: number, group: string) => ({ lane: "right" as const, row, group });

function profileJobTree(jobId: JobId, labels: [string, string, string, string, string], support = false): SkillNode[] {
  return [
    { id: `${jobId}.atk_1`, jobId, name: "基礎訓練", description: "攻撃力 x1.06", type: "statMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.06 } },
    { id: `${jobId}.skill_1`, jobId, name: labels[0], description: "技1。攻撃力 x1.08", type: "active", cost: 2, requires: [`${jobId}.atk_1`], layout: trunk(2), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.08 } },
    { id: `${jobId}.skill_2`, jobId, name: labels[1], description: "技2。攻撃速度 x1.06", type: "active", cost: 3, requires: [`${jobId}.skill_1`], layout: left(3, "技2"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.06 } },
    { id: `${jobId}.skill_3`, jobId, name: labels[2], description: support ? "技3。全職業の攻撃力 x1.02" : "技3。攻撃力 x1.10", type: "active", cost: 4, requires: [`${jobId}.skill_1`], layout: right(3, "技3"), effect: support ? { kind: "globalMultiplier", stat: "attack", multiplier: 1.02 } : { kind: "statMultiplier", stat: "attack", multiplier: 1.1 } },
    { id: `${jobId}.skill_4`, jobId, name: labels[3], description: support ? "技4。全職業の攻撃速度 x1.02" : "技4。攻撃力 x1.12", type: "active", cost: 6, requires: [`${jobId}.skill_2`], layout: left(4, "技4"), effect: support ? { kind: "globalMultiplier", stat: "speed", multiplier: 1.02 } : { kind: "statMultiplier", stat: "attack", multiplier: 1.12 } },
    { id: `${jobId}.spd_1`, jobId, name: "熟練", description: "攻撃速度 x1.08", type: "statMultiplier", cost: 6, requires: [`${jobId}.skill_3`], layout: right(4, "熟練"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.08 } },
    { id: `${jobId}.special`, jobId, name: labels[4], description: "必殺技。攻撃力 x1.20", type: "active", cost: 10, requires: [`${jobId}.skill_4`, `${jobId}.spd_1`], layout: trunk(5), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.2 } },
    { id: `${jobId}.global_1`, jobId, name: "職能共有", description: "全職業の攻撃力 x1.03", type: "globalMultiplier", cost: 12, requires: [`${jobId}.special`], layout: trunk(6), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.03 } }
  ];
}

export const VILLAGER_TREE: SkillNode[] = [
  { id: "villager.atk_1", jobId: "villager", name: "小さな拳", description: "攻撃力 x1.03", type: "statMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.03 } },
  { id: "villager.choice_1", jobId: "villager", name: "最初の仲間", description: "戦士 / 魔法使い / 弓使いから1職を解放", type: "jobUnlock", cost: 1, requires: ["villager.atk_1"], layout: trunk(2), effect: { kind: "jobUnlock", options: ["warrior", "mage", "archer"] } },
  { id: "villager.spd_1", jobId: "villager", name: "身軽さ", description: "攻撃速度 x1.03", type: "statMultiplier", cost: 1, requires: ["villager.choice_1"], layout: trunk(3), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.03 } },
  { id: "villager.atk_2", jobId: "villager", name: "握り拳", description: "攻撃力 x1.03", type: "statMultiplier", cost: 1, requires: ["villager.spd_1"], layout: trunk(4), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.03 } },
  { id: "villager.global_exp_1", jobId: "villager", name: "経験の共有", description: "全職業の経験値 x1.05", type: "globalMultiplier", cost: 4, requires: ["villager.atk_2"], layout: left(4, "EXP"), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.05 } },
  { id: "villager.spd_2", jobId: "villager", name: "駆け足", description: "攻撃速度 x1.03", type: "statMultiplier", cost: 1, requires: ["villager.atk_2"], layout: trunk(5), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.03 } },
  { id: "villager.atk_3", jobId: "villager", name: "石投げ訓練", description: "攻撃力 x1.04", type: "statMultiplier", cost: 2, requires: ["villager.spd_2"], layout: trunk(6), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.04 } },
  { id: "villager.choice_2", jobId: "villager", name: "二人目の仲間", description: "残り2職から1職を解放", type: "jobUnlock", cost: 2, requires: ["villager.atk_3"], layout: trunk(7), effect: { kind: "jobUnlock", options: ["warrior", "mage", "archer"] } },
  { id: "villager.guts", jobId: "villager", name: "根性", description: "低HPの雑魚を一撃で倒す確率 10%", type: "passive", cost: 4, requires: ["villager.choice_2"], layout: right(7, "根性"), effect: { kind: "flag", flag: "guts_10" } },
  { id: "villager.spd_3", jobId: "villager", name: "足さばき", description: "攻撃速度 x1.04", type: "statMultiplier", cost: 2, requires: ["villager.choice_2"], layout: trunk(8), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.04 } },
  { id: "villager.atk_4", jobId: "villager", name: "腰を入れる", description: "攻撃力 x1.04", type: "statMultiplier", cost: 2, requires: ["villager.spd_3"], layout: trunk(9), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.04 } },
  { id: "villager.punch", jobId: "villager", name: "気合パンチ", description: "10秒ごとに x5 ダメージ", type: "active", cost: 5, requires: ["villager.atk_4"], layout: left(9, "気合"), effect: { kind: "flag", flag: "punch_10x5" } },
  { id: "villager.spd_4", jobId: "villager", name: "踏み込み", description: "攻撃速度 x1.04", type: "statMultiplier", cost: 2, requires: ["villager.atk_4"], layout: trunk(10), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.04 } },
  { id: "villager.atk_5", jobId: "villager", name: "全力パンチ", description: "攻撃力 x1.05", type: "statMultiplier", cost: 2, requires: ["villager.spd_4"], layout: trunk(11), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.05 } },
  { id: "villager.choice_3", jobId: "villager", name: "三人目の仲間", description: "最後の1職を解放", type: "jobUnlock", cost: 3, requires: ["villager.atk_5"], layout: trunk(12), effect: { kind: "jobUnlock", options: ["warrior", "mage", "archer"] } },
  { id: "villager.spd_5", jobId: "villager", name: "手数稽古", description: "攻撃速度 x1.05", type: "statMultiplier", cost: 2, requires: ["villager.choice_3"], layout: trunk(13), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.05 } },
  { id: "villager.cheer", jobId: "villager", name: "応援", description: "30秒ごとに5秒間、全員攻撃力 x1.10", type: "active", cost: 6, requires: ["villager.spd_5"], layout: right(13, "応援"), effect: { kind: "flag", flag: "cheer_30_5_110" } },
  { id: "villager.atk_6", jobId: "villager", name: "胆力", description: "攻撃力 x1.05", type: "statMultiplier", cost: 2, requires: ["villager.spd_5"], layout: trunk(14), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.05 } },
  { id: "villager.spd_6", jobId: "villager", name: "反復練習", description: "攻撃速度 x1.05", type: "statMultiplier", cost: 2, requires: ["villager.atk_6"], layout: trunk(15), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.05 } },
  { id: "villager.atk_7", jobId: "villager", name: "負けん気", description: "攻撃力 x1.05", type: "statMultiplier", cost: 3, requires: ["villager.spd_6"], layout: trunk(16), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.05 } },
  { id: "villager.global_atk_1", jobId: "villager", name: "全員の攻撃力", description: "全職業の攻撃力 x1.03", type: "globalMultiplier", cost: 6, requires: ["villager.atk_7"], layout: left(16, "攻撃"), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.03 } },
  { id: "villager.spd_7", jobId: "villager", name: "村の早駆け", description: "攻撃速度 x1.05", type: "statMultiplier", cost: 3, requires: ["villager.atk_7"], layout: trunk(17), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.05 } },
  { id: "villager.atk_8", jobId: "villager", name: "意地の一撃", description: "攻撃力 x1.06", type: "statMultiplier", cost: 3, requires: ["villager.spd_7"], layout: trunk(18), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.06 } },
  { id: "villager.global_gold_1", jobId: "villager", name: "村の商い", description: "全職業のゴールド x1.05", type: "globalMultiplier", cost: 6, requires: ["villager.atk_8"], layout: right(18, "ゴールド"), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.05 } },
  { id: "villager.spd_8", jobId: "villager", name: "疾走", description: "攻撃速度 x1.06", type: "statMultiplier", cost: 3, requires: ["villager.atk_8"], layout: trunk(19), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.06 } },
  { id: "villager.atk_9", jobId: "villager", name: "不屈の拳", description: "攻撃力 x1.06", type: "statMultiplier", cost: 3, requires: ["villager.spd_8"], layout: trunk(20), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.06 } },
  { id: "villager.spd_9", jobId: "villager", name: "止まらぬ足", description: "攻撃速度 x1.06", type: "statMultiplier", cost: 3, requires: ["villager.atk_9"], layout: trunk(21), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.06 } },
  { id: "villager.atk_10", jobId: "villager", name: "勇気の拳", description: "攻撃力 x1.07", type: "statMultiplier", cost: 4, requires: ["villager.spd_9"], layout: trunk(22), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.07 } },
  { id: "villager.spd_10", jobId: "villager", name: "勇気の足", description: "攻撃速度 x1.07", type: "statMultiplier", cost: 4, requires: ["villager.atk_10"], layout: trunk(23), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.07 } },
  { id: "villager.global_spd_1", jobId: "villager", name: "全員の攻撃速度", description: "全職業の攻撃速度 x1.03", type: "globalMultiplier", cost: 8, requires: ["villager.spd_10"], layout: right(23, "速度"), effect: { kind: "globalMultiplier", stat: "speed", multiplier: 1.03 } },
  { id: "villager.atk_11", jobId: "villager", name: "英雄への一歩", description: "攻撃力 x1.07", type: "statMultiplier", cost: 4, requires: ["villager.spd_10"], layout: trunk(24), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.07 } },
  { id: "villager.spd_11", jobId: "villager", name: "英雄への助走", description: "攻撃速度 x1.07", type: "statMultiplier", cost: 4, requires: ["villager.atk_11"], layout: trunk(25), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.07 } },
  { id: "villager.global_exp_2", jobId: "villager", name: "経験の継承", description: "全職業の経験値 x1.08", type: "globalMultiplier", cost: 10, requires: ["villager.global_exp_1"], layout: left(5, "EXP"), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.08 } },
  { id: "villager.global_exp_3", jobId: "villager", name: "経験の伝承", description: "全職業の経験値 x1.12", type: "globalMultiplier", cost: 16, requires: ["villager.global_exp_2"], layout: left(6, "EXP"), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.12 } },
  { id: "villager.guts_15", jobId: "villager", name: "根性強化", description: "低HPの雑魚を一撃で倒す確率 15%", type: "passive", cost: 6, requires: ["villager.guts"], layout: right(8, "根性"), effect: { kind: "flag", flag: "guts_15" } },
  { id: "villager.guts_20", jobId: "villager", name: "根性熟練", description: "低HPの雑魚を一撃で倒す確率 20%", type: "passive", cost: 9, requires: ["villager.guts_15"], layout: right(9, "根性"), effect: { kind: "flag", flag: "guts_20" } },
  { id: "villager.guts_25", jobId: "villager", name: "村人の意地", description: "低HPの雑魚を一撃で倒す確率 25%", type: "passive", cost: 14, requires: ["villager.guts_20"], layout: right(10, "根性"), effect: { kind: "flag", flag: "guts_25" } },
  { id: "villager.punch_10x7", jobId: "villager", name: "気合強化", description: "気合パンチ 10秒ごとに x7", type: "active", cost: 7, requires: ["villager.punch"], layout: left(10, "気合"), effect: { kind: "flag", flag: "punch_10x7" } },
  { id: "villager.punch_8x7", jobId: "villager", name: "気合短縮", description: "気合パンチ 8秒ごとに x7", type: "active", cost: 10, requires: ["villager.punch_10x7"], layout: left(11, "気合"), effect: { kind: "flag", flag: "punch_8x7" } },
  { id: "villager.punch_7x8", jobId: "villager", name: "気合完成", description: "気合パンチ 7秒ごとに x8", type: "active", cost: 14, requires: ["villager.punch_8x7"], layout: left(12, "気合"), effect: { kind: "flag", flag: "punch_7x8" } },
  { id: "villager.cheer_7s", jobId: "villager", name: "応援延長", description: "応援の効果時間が7秒になる", type: "active", cost: 8, requires: ["villager.cheer"], layout: right(14, "応援"), effect: { kind: "flag", flag: "cheer_30_7_110" } },
  { id: "villager.cheer_115", jobId: "villager", name: "応援強化", description: "応援中、全員攻撃力 x1.15", type: "active", cost: 10, requires: ["villager.cheer_7s"], layout: right(15, "応援"), effect: { kind: "flag", flag: "cheer_30_7_115" } },
  { id: "villager.cheer_speed", jobId: "villager", name: "速攻応援", description: "応援中、さらに全員攻撃速度 x1.05", type: "active", cost: 13, requires: ["villager.cheer_115"], layout: right(16, "応援"), effect: { kind: "flag", flag: "cheer_30_7_115_105" } },
  { id: "villager.cheer_complete", jobId: "villager", name: "応援完成", description: "25秒ごとに8秒間、全員攻撃力 x1.15 + 攻撃速度 x1.05", type: "active", cost: 16, requires: ["villager.cheer_speed"], layout: right(17, "応援"), effect: { kind: "flag", flag: "cheer_25_8_115_105" } },
  { id: "villager.global_atk_2", jobId: "villager", name: "全員の攻撃力 II", description: "全職業の攻撃力 x1.05", type: "globalMultiplier", cost: 9, requires: ["villager.global_atk_1"], layout: left(17, "攻撃"), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.05 } },
  { id: "villager.global_atk_3", jobId: "villager", name: "全員の攻撃力 III", description: "全職業の攻撃力 x1.08", type: "globalMultiplier", cost: 14, requires: ["villager.global_atk_2"], layout: left(18, "攻撃"), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.08 } },
  { id: "villager.global_gold_2", jobId: "villager", name: "村の交易", description: "全職業のゴールド x1.08", type: "globalMultiplier", cost: 9, requires: ["villager.global_gold_1"], layout: right(19, "ゴールド"), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.08 } },
  { id: "villager.global_gold_3", jobId: "villager", name: "村の大市", description: "全職業のゴールド x1.12", type: "globalMultiplier", cost: 14, requires: ["villager.global_gold_2"], layout: right(20, "ゴールド"), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.12 } },
  { id: "villager.global_spd_2", jobId: "villager", name: "全員の攻撃速度 II", description: "全職業の攻撃速度 x1.05", type: "globalMultiplier", cost: 13, requires: ["villager.global_spd_1"], layout: right(24, "速度"), effect: { kind: "globalMultiplier", stat: "speed", multiplier: 1.05 } }
];

const BASIC_JOB_TREES: Partial<Record<JobId, SkillNode[]>> = {
  warrior: [
    { id: "warrior.atk_1", jobId: "warrior", name: "剣技強化", description: "攻撃力 x1.06", type: "statMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.06 } },
    { id: "warrior.spd_1", jobId: "warrior", name: "踏み込み", description: "攻撃速度 x1.04", type: "statMultiplier", cost: 1, requires: ["warrior.atk_1"], layout: trunk(2), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.04 } },
    { id: "warrior.atk_2", jobId: "warrior", name: "重斬り", description: "攻撃力 x1.08", type: "statMultiplier", cost: 2, requires: ["warrior.spd_1"], layout: trunk(3), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.08 } },
    { id: "warrior.atk_3", jobId: "warrior", name: "両手持ち", description: "攻撃力 x1.10", type: "statMultiplier", cost: 3, requires: ["warrior.atk_2"], layout: left(4, "騎士"), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.1 } },
    { id: "warrior.spd_2", jobId: "warrior", name: "戦場の足", description: "攻撃速度 x1.06", type: "statMultiplier", cost: 3, requires: ["warrior.atk_2"], layout: right(4, "鍛冶"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.06 } },
    { id: "warrior.knight_soul", jobId: "warrior", name: "騎士の魂・戦", description: "騎士解放に必要な魂ノード", type: "soul", cost: 4, requires: ["warrior.atk_3"], layout: left(5, "騎士"), effect: { kind: "flag", flag: "soul_knight_warrior" } },
    { id: "warrior.blacksmith_soul", jobId: "warrior", name: "鍛冶の魂・力", description: "鍛冶師解放に必要な魂ノード", type: "soul", cost: 4, requires: ["warrior.spd_2"], layout: right(5, "鍛冶"), effect: { kind: "flag", flag: "soul_blacksmith_warrior" } },
    { id: "warrior.atk_4", jobId: "warrior", name: "武勇の証", description: "攻撃力 x1.12", type: "statMultiplier", cost: 6, requires: ["warrior.knight_soul", "warrior.blacksmith_soul"], layout: trunk(6), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.12 } },
    { id: "warrior.global_atk_1", jobId: "warrior", name: "前線指揮", description: "全職業の攻撃力 x1.03", type: "globalMultiplier", cost: 8, requires: ["warrior.atk_4"], layout: trunk(7), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.03 } }
  ],
  mage: [
    { id: "mage.atk_1", jobId: "mage", name: "魔力集中", description: "攻撃力 x1.06", type: "statMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.06 } },
    { id: "mage.skill_1", jobId: "mage", name: "マジックボルト", description: "技1。攻撃力 x1.08", type: "active", cost: 2, requires: ["mage.atk_1"], layout: trunk(2), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.08 } },
    { id: "mage.skill_2", jobId: "mage", name: "スターシャワー", description: "技2。攻撃速度 x1.06", type: "active", cost: 3, requires: ["mage.skill_1"], layout: left(3, "技2"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.06 } },
    { id: "mage.skill_3", jobId: "mage", name: "ルーンフィールド", description: "技3。全職業の攻撃力 x1.02", type: "active", cost: 4, requires: ["mage.skill_1"], layout: right(3, "技3"), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.02 } },
    { id: "mage.skill_4", jobId: "mage", name: "コメット", description: "技4。攻撃力 x1.12", type: "active", cost: 6, requires: ["mage.skill_2"], layout: left(4, "技4"), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.12 } },
    { id: "mage.cast_1", jobId: "mage", name: "高速詠唱", description: "攻撃速度 x1.08", type: "statMultiplier", cost: 6, requires: ["mage.skill_3"], layout: right(4, "詠唱"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.08 } },
    { id: "mage.special", jobId: "mage", name: "アストラルバースト", description: "必殺技。攻撃力 x1.20", type: "active", cost: 10, requires: ["mage.skill_4", "mage.cast_1"], layout: trunk(5), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.2 } },
    { id: "mage.global_atk_1", jobId: "mage", name: "魔力供給", description: "全職業の攻撃力 x1.03", type: "globalMultiplier", cost: 12, requires: ["mage.special"], layout: trunk(6), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.03 } }
  ],
  priest: [
    { id: "priest.global_exp_1", jobId: "priest", name: "祈り", description: "全職業の経験値 x1.03", type: "globalMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.03 } },
    { id: "priest.spd_1", jobId: "priest", name: "祝福の手", description: "攻撃速度 x1.04", type: "statMultiplier", cost: 1, requires: ["priest.global_exp_1"], layout: trunk(2), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.04 } },
    { id: "priest.global_exp_2", jobId: "priest", name: "学びの祝福", description: "全職業の経験値 x1.05", type: "globalMultiplier", cost: 3, requires: ["priest.spd_1"], layout: left(3, "経験"), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.05 } },
    { id: "priest.global_spd_1", jobId: "priest", name: "加護の風", description: "全職業の攻撃速度 x1.02", type: "globalMultiplier", cost: 4, requires: ["priest.spd_1"], layout: right(3, "加護"), effect: { kind: "globalMultiplier", stat: "speed", multiplier: 1.02 } },
    { id: "priest.knight_soul", jobId: "priest", name: "騎士の魂・聖", description: "騎士解放に必要な魂ノード", type: "soul", cost: 4, requires: ["priest.global_spd_1"], layout: right(4, "騎士"), effect: { kind: "flag", flag: "soul_knight_priest" } },
    { id: "priest.global_exp_3", jobId: "priest", name: "大祈祷", description: "全職業の経験値 x1.08", type: "globalMultiplier", cost: 8, requires: ["priest.global_exp_2", "priest.knight_soul"], layout: trunk(5), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.08 } }
  ],
  archer: [
    { id: "archer.spd_1", jobId: "archer", name: "速射", description: "攻撃速度 x1.06", type: "statMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.06 } },
    { id: "archer.atk_1", jobId: "archer", name: "狙撃", description: "攻撃力 x1.05", type: "statMultiplier", cost: 1, requires: ["archer.spd_1"], layout: trunk(2), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.05 } },
    { id: "archer.spd_2", jobId: "archer", name: "連射姿勢", description: "攻撃速度 x1.08", type: "statMultiplier", cost: 2, requires: ["archer.atk_1"], layout: left(3, "速射"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.08 } },
    { id: "archer.atk_2", jobId: "archer", name: "急所狙い", description: "攻撃力 x1.07", type: "passive", cost: 3, requires: ["archer.atk_1"], layout: right(3, "狙撃"), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.07 } },
    { id: "archer.thief_soul", jobId: "archer", name: "盗賊の魂・速", description: "盗賊解放に必要な魂ノード", type: "soul", cost: 4, requires: ["archer.atk_2"], layout: right(4, "盗賊"), effect: { kind: "flag", flag: "soul_thief_archer" } },
    { id: "archer.spd_3", jobId: "archer", name: "矢継ぎ早", description: "攻撃速度 x1.12", type: "statMultiplier", cost: 7, requires: ["archer.spd_2", "archer.thief_soul"], layout: trunk(5), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.12 } },
    { id: "archer.global_gold_1", jobId: "archer", name: "狩猟成果", description: "全職業のゴールド x1.03", type: "globalMultiplier", cost: 8, requires: ["archer.spd_3"], layout: trunk(6), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.03 } }
  ],
  merchant: [
    { id: "merchant.global_gold_1", jobId: "merchant", name: "商才", description: "全職業のゴールド x1.03", type: "globalMultiplier", cost: 1, requires: [], layout: trunk(1), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.03 } },
    { id: "merchant.global_exp_1", jobId: "merchant", name: "帳簿術", description: "全職業の経験値 x1.03", type: "globalMultiplier", cost: 2, requires: ["merchant.global_gold_1"], layout: trunk(2), effect: { kind: "globalMultiplier", stat: "exp", multiplier: 1.03 } },
    { id: "merchant.global_gold_2", jobId: "merchant", name: "仕入れ拡大", description: "全職業のゴールド x1.05", type: "globalMultiplier", cost: 3, requires: ["merchant.global_exp_1"], layout: trunk(3), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.05 } },
    { id: "merchant.thief_soul", jobId: "merchant", name: "盗賊の魂・技", description: "盗賊解放に必要な魂ノード", type: "soul", cost: 4, requires: ["merchant.global_gold_2"], layout: left(4, "盗賊"), effect: { kind: "flag", flag: "soul_thief_merchant" } },
    { id: "merchant.blacksmith_soul", jobId: "merchant", name: "鍛冶の魂・匠", description: "鍛冶師解放に必要な魂ノード", type: "soul", cost: 4, requires: ["merchant.global_gold_2"], layout: right(4, "鍛冶"), effect: { kind: "flag", flag: "soul_blacksmith_merchant" } },
    { id: "merchant.global_gold_3", jobId: "merchant", name: "隊商網", description: "全職業のゴールド x1.08", type: "globalMultiplier", cost: 8, requires: ["merchant.thief_soul", "merchant.blacksmith_soul"], layout: trunk(5), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.08 } }
  ],
  knight: [
    { id: "knight.atk_1", jobId: "knight", name: "騎士剣術", description: "攻撃力 x1.08", type: "statMultiplier", cost: 2, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.08 } },
    { id: "knight.spd_1", jobId: "knight", name: "盾歩法", description: "攻撃速度 x1.05", type: "statMultiplier", cost: 2, requires: ["knight.atk_1"], layout: trunk(2), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.05 } },
    { id: "knight.global_atk_1", jobId: "knight", name: "守護の号令", description: "全職業の攻撃力 x1.04", type: "globalMultiplier", cost: 5, requires: ["knight.spd_1"], layout: left(3, "号令"), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.04 } },
    { id: "knight.atk_2", jobId: "knight", name: "聖騎突撃", description: "攻撃力 x1.12", type: "active", cost: 7, requires: ["knight.spd_1"], layout: right(3, "突撃"), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.12 } },
    { id: "knight.global_spd_1", jobId: "knight", name: "隊列指揮", description: "全職業の攻撃速度 x1.03", type: "globalMultiplier", cost: 9, requires: ["knight.global_atk_1", "knight.atk_2"], layout: trunk(4), effect: { kind: "globalMultiplier", stat: "speed", multiplier: 1.03 } }
  ],
  thief: [
    { id: "thief.spd_1", jobId: "thief", name: "早業", description: "攻撃速度 x1.10", type: "statMultiplier", cost: 2, requires: [], layout: trunk(1), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.1 } },
    { id: "thief.atk_1", jobId: "thief", name: "背面取り", description: "攻撃力 x1.07", type: "passive", cost: 2, requires: ["thief.spd_1"], layout: left(2, "急所"), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.07 } },
    { id: "thief.spd_2", jobId: "thief", name: "二連突き", description: "攻撃速度 x1.12", type: "active", cost: 5, requires: ["thief.spd_1"], layout: right(2, "連撃"), effect: { kind: "statMultiplier", stat: "speed", multiplier: 1.12 } },
    { id: "thief.global_gold_1", jobId: "thief", name: "戦利品回収", description: "全職業のゴールド x1.04", type: "globalMultiplier", cost: 7, requires: ["thief.spd_2"], layout: right(3, "回収"), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.04 } },
    { id: "thief.atk_2", jobId: "thief", name: "致命の刃", description: "攻撃力 x1.12", type: "passive", cost: 9, requires: ["thief.atk_1", "thief.global_gold_1"], layout: trunk(4), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.12 } }
  ],
  blacksmith: [
    { id: "blacksmith.global_atk_1", jobId: "blacksmith", name: "武器研磨", description: "全職業の攻撃力 x1.04", type: "globalMultiplier", cost: 2, requires: [], layout: trunk(1), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.04 } },
    { id: "blacksmith.atk_1", jobId: "blacksmith", name: "槌の扱い", description: "攻撃力 x1.06", type: "statMultiplier", cost: 2, requires: ["blacksmith.global_atk_1"], layout: left(2, "槌"), effect: { kind: "statMultiplier", stat: "attack", multiplier: 1.06 } },
    { id: "blacksmith.global_atk_2", jobId: "blacksmith", name: "量産鍛造", description: "全職業の攻撃力 x1.05", type: "globalMultiplier", cost: 5, requires: ["blacksmith.global_atk_1"], layout: right(2, "鍛造"), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.05 } },
    { id: "blacksmith.global_gold_1", jobId: "blacksmith", name: "修理商売", description: "全職業のゴールド x1.03", type: "globalMultiplier", cost: 6, requires: ["blacksmith.atk_1"], layout: left(3, "商売"), effect: { kind: "globalMultiplier", stat: "gold", multiplier: 1.03 } },
    { id: "blacksmith.global_atk_3", jobId: "blacksmith", name: "名工の炉", description: "全職業の攻撃力 x1.08", type: "globalMultiplier", cost: 10, requires: ["blacksmith.global_gold_1", "blacksmith.global_atk_2"], layout: trunk(4), effect: { kind: "globalMultiplier", stat: "attack", multiplier: 1.08 } }
  ],
  martialArtist: profileJobTree("martialArtist", ["正拳連打", "爆裂掌", "闘気集中", "無影脚", "羅漢崩山拳"]),
  magicSwordsman: profileJobTree("magicSwordsman", ["魔刃斬", "属性連斬", "魔力循環", "剣魔同調", "アルカナブレイク"]),
  bard: profileJobTree("bard", ["勇気の一節", "響きの刃", "鼓舞の旋律", "戦歌の余韻", "英雄譚フィナーレ"], true),
  exHero: profileJobTree("exHero", ["古びた聖剣", "勇者の勘", "背中で語る", "再起の構え", "ラストブレイブ"]),
  automatonist: profileJobTree("automatonist", ["歯車投げ", "からくり突撃", "自動修復", "機巧展開", "百機夜行"], true),
  idol: profileJobTree("idol", ["きらめきステップ", "ハートビーム", "ファンサービス", "スポットライト", "スターダムライブ"], true),
  cook: profileJobTree("cook", ["フライパンアタック", "香辛料バースト", "まかない支援", "勝負料理", "満漢全席スマッシュ"], true),
  graffitiArtist: profileJobTree("graffitiArtist", ["ペイントショット", "スプレーラッシュ", "戦場ペイント", "極彩タグ", "ワールドリライト"], true),
  paladin: profileJobTree("paladin", ["セイクリッドスラッシュ", "ホーリーチャージ", "守護祈願", "聖盾展開", "グランドクロス"]),
  dragoon: profileJobTree("dragoon", ["ドラゴンランス", "空牙突き", "竜気解放", "急降下槍", "竜星墜とし"]),
  inkFlorist: profileJobTree("inkFlorist", ["墨花一筆", "花嵐", "墨の結界", "満開の印", "百花墨染"], true),
  dancer: profileJobTree("dancer", ["回転斬舞", "風花ステップ", "鼓舞の舞", "残影舞踏", "天女乱舞"], true),
  pugilist: profileJobTree("pugilist", ["疾風拳", "旋風脚", "呼吸法", "破岩連脚", "天地双撃"]),
  clown: profileJobTree("clown", ["びっくり箱", "トリックナイフ", "笑いの渦", "大仕掛け", "カーテンコール"], true),
  sage: profileJobTree("sage", ["賢者の火", "秘術連鎖", "叡智の環", "大魔導式", "アカシックノヴァ"], true),
  ninja: profileJobTree("ninja", ["影斬り", "手裏剣乱舞", "忍法・霞", "分身連撃", "影縫い終ノ太刀"]),
  dreamEater: profileJobTree("dreamEater", ["夢の押し売り", "悪夢のくしゃみ", "おやすみの歌", "夢の国への招待", "大夢幻・うたたねの果て"], true),
  puppeteer: profileJobTree("puppeteer", ["壱号ちゃん突撃", "連舞・三人官女", "糸の揺りかご", "秘蔵の子・零号ちゃん", "糸繰大演舞・千手万操"]),
  warGod: profileJobTree("warGod", ["断獄", "麒麟穿光", "泰山の威", "覇道の一瞥", "天罰覿面・麒麟顕現"]),
  starChild: profileJobTree("starChild", ["流れ星アタック", "きらきら星弾", "だいすきハグ", "ねむねむタイム", "おほしさまシャワー"], true),
  freeloader: profileJobTree("freeloader", ["壺投げ", "尻尾はたき", "拾いもの", "化けの皮", "千年狐・本性開帳"], true)
};

export const SKILL_TREES: Partial<Record<JobId, SkillNode[]>> = {
  villager: VILLAGER_TREE,
  ...BASIC_JOB_TREES
};
