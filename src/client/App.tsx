import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { JOBS, JOB_ORDER } from "../game/data/jobs";
import { FACILITIES, facilityCost, facilityEffectLabel, facilityOfflineHours } from "../game/data/facilities";
import { bossHp, mobsRequired, mobHp, upgradeCost } from "../game/data/stages";
import { SKILL_TREES } from "../game/data/skillTrees";
import { computeEffectiveGlobalMultipliers } from "../game/engine/global";
import { canPrestige, equipPrestigeSlot, performPrestige, prestigeBookCost, type PrestigeRoll } from "../game/engine/prestige";
import { computeStats } from "../game/engine/stats";
import { tickGame } from "../game/engine/tick";
import { formatNumber, formatPercent } from "../game/format";
import { autoAllocateExp, buySkillNode, hireJob, toggleAutoAllocateExp, upgradeFacility, upgradeStat } from "../game/state/actions";
import { createInitialSave } from "../game/state/initialState";
import type { JobId, JobState, SaveData, SkillNode, StatId } from "../game/types";
import { IndexedDbSaveRepository } from "../storage/indexedDbSaveRepository";
import { SPRITE_FRAME_BOUNDS } from "./spriteFrameBounds";
import type { SpriteSheetBounds } from "./spriteFrameBounds";

const saveRepository = new IndexedDbSaveRepository();
const TICK_MS = 250;
const GRID_PAGE_SIZE = 9;
type JobSpriteConfig = {
  url: string;
  skillsUrl?: string;
  effectsUrl?: string;
  folder?: string;
  columns: number;
  rows: number;
  idleRow: number;
  attackRow: number;
};
const oldSprite = (url: string): JobSpriteConfig => ({ url, columns: 4, rows: 4, idleRow: 0, attackRow: 2 });
const sheetSprite = (folder: string): JobSpriteConfig => ({
  url: `/assets/sprites/jobs/${folder}/base-transparent.png`,
  skillsUrl: `/assets/sprites/jobs/${folder}/skills-transparent.png`,
  effectsUrl: `/assets/sprites/jobs/${folder}/effects-transparent.png`,
  folder,
  columns: 5,
  rows: 5,
  idleRow: 0,
  attackRow: 2
});
const JOB_SPRITES: Partial<Record<JobId, JobSpriteConfig>> = {
  villager: sheetSprite("villager"),
  warrior: sheetSprite("warrior"),
  mage: sheetSprite("mage"),
  priest: sheetSprite("priest"),
  archer: sheetSprite("archer"),
  martialArtist: sheetSprite("martialArtist"),
  merchant: oldSprite("/assets/job-merchant.png"),
  knight: oldSprite("/assets/job-warrior.png"),
  thief: sheetSprite("thief"),
  blacksmith: sheetSprite("blacksmith"),
  magicSwordsman: sheetSprite("magicSwordsman"),
  bard: sheetSprite("bard"),
  exHero: sheetSprite("exHero"),
  idol: sheetSprite("idol"),
  cook: sheetSprite("cook"),
  graffitiArtist: sheetSprite("graffitiArtist"),
  paladin: sheetSprite("paladin"),
  dragoon: sheetSprite("dragoon"),
  inkFlorist: sheetSprite("inkFlorist"),
  dancer: sheetSprite("dancer"),
  pugilist: sheetSprite("pugilist"),
  ninja: sheetSprite("ninja"),
  dreamEater: sheetSprite("dreamEater"),
  warGod: sheetSprite("warGod"),
  starChild: sheetSprite("starChild"),
  freeloader: sheetSprite("freeloader")
};
const ENEMY_SPRITES = ["/assets/enemy-1.png", "/assets/enemy-2.png", "/assets/enemy-3.png", "/assets/enemy-4.png", "/assets/enemy-5.png"];
const BOSS_SPRITES = ["/assets/boss-1.png", "/assets/boss-2.png", "/assets/boss-3.png", "/assets/boss-4.png"];
type MainTab = "home" | "growth" | "facility" | "record";
type View = "grid" | "detail" | "tree" | "guild" | "prestige" | "record";
type GrowthPanel = "stats" | "upgrade" | "tree" | "skills" | "branch";
type FacilityCategory = "guild" | "prestige";

export function App() {
  const [save, setSave] = useState<SaveData>(() => createInitialSave());
  const [selectedJobId, setSelectedJobId] = useState<JobId>("villager");
  const [gridPage, setGridPage] = useState(0);
  const [activeTab, setActiveTab] = useState<MainTab>("home");
  const [view, setView] = useState<View>("grid");
  const [growthPanel, setGrowthPanel] = useState<GrowthPanel>("upgrade");
  const [facilityCategory, setFacilityCategory] = useState<FacilityCategory>("guild");
  const [message, setMessage] = useState<string>("");
  const [pendingPrestige, setPendingPrestige] = useState<{ jobId: JobId; roll: PrestigeRoll } | null>(null);
  const lastTickRef = useRef(Date.now());
  const saveRef = useRef(save);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    let cancelled = false;
    saveRepository.load().then((loaded) => {
      if (cancelled) return;
      if (!loaded) return;
      const normalized = normalizeSave(loaded);
      const offlineLimit = facilityOfflineHours(normalized.guild.facilities.warehouse) * 60 * 60 * 1000;
      const elapsed = Math.min(offlineLimit, Date.now() - normalized.savedAt);
      setSave(autoAllocateExp(tickGame(normalized, elapsed).state));
      setMessage(elapsed > 5000 ? `オフライン報酬を ${Math.floor(elapsed / 1000)} 秒分反映しました` : "");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastTickRef.current;
      lastTickRef.current = now;
      setSave((current) => autoAllocateExp(tickGame(current, elapsed).state));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void saveRepository.save(saveRef.current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const unlockedCount = JOB_ORDER.filter((jobId) => save.jobs[jobId].unlocked).length;
  const gridPageCount = Math.max(1, Math.ceil(unlockedCount / GRID_PAGE_SIZE));

  useEffect(() => {
    setGridPage((current) => Math.min(current, gridPageCount - 1));
  }, [gridPageCount]);

  function applyResult(result: { ok: boolean; state: SaveData; message?: string }) {
    setSave(result.state);
    if (result.message) setMessage(result.message);
    if (result.ok && result.message === undefined) setMessage("");
  }

  function handleUpgrade(stat: StatId) {
    applyResult(upgradeStat(save, selectedJobId, stat));
  }

  function handleHire(jobId: JobId) {
    const result = hireJob(save, jobId);
    applyResult(result);
    if (result.ok) setMessage(`${JOBS[jobId].name}を雇用しました`);
  }

  function handleBuyNode(node: SkillNode, selected?: JobId) {
    const result = buySkillNode(save, node.id, selected);
    applyResult(result);
    if (result.ok && node.effect.kind === "jobUnlock" && selected) {
      setMessage(`${JOBS[selected].name}が加入しました`);
    }
  }

  function handleFacilityUpgrade(id: keyof SaveData["guild"]["facilities"]) {
    applyResult(upgradeFacility(save, id));
  }

  function handleToggleAutoAllocateExp() {
    const result = toggleAutoAllocateExp(save);
    applyResult(result);
    setMessage(result.state.guild.autoAllocateExp ? "自動経験値振りをONにしました" : "自動経験値振りをOFFにしました");
  }

  function handlePrestige(jobId: JobId) {
    const result = performPrestige(save, jobId);
    setSave(result.state);
    if (!result.ok) {
      setMessage(result.message ?? "転生できません");
      return;
    }
    if (result.roll) {
      setPendingPrestige({ jobId, roll: result.roll });
      setMessage(`${JOBS[jobId].name}が転生しました`);
    }
  }

  function handleEquipPrestige(slotIndex: number) {
    if (!pendingPrestige) return;
    setSave((current) => equipPrestigeSlot(current, pendingPrestige.jobId, slotIndex, pendingPrestige.roll));
    setMessage(`${pendingPrestige.roll.label}をセットしました`);
    setPendingPrestige(null);
  }

  function switchTab(tab: MainTab) {
    setActiveTab(tab);
    if (tab === "home") setView("grid");
    if (tab === "growth") setView("tree");
    if (tab === "facility") {
      setFacilityCategory("guild");
      setView("guild");
    }
    if (tab === "record") setView("record");
  }

  return (
    <main className="app-shell">
      {message ? <div className="toast">{message}</div> : null}

      {view === "grid" ? (
        <GridView
          save={save}
          unlockedCount={unlockedCount}
          selectedJobId={selectedJobId}
          page={gridPage}
          pageCount={gridPageCount}
          onSelect={(jobId) => {
            setSelectedJobId(jobId);
            setView("detail");
          }}
          onPrevPage={() => setGridPage((current) => (current + gridPageCount - 1) % gridPageCount)}
          onNextPage={() => setGridPage((current) => (current + 1) % gridPageCount)}
          onHire={handleHire}
        />
      ) : view === "detail" ? (
        <DetailView
          save={save}
          jobId={selectedJobId}
          onBack={() => setView("grid")}
          onTree={() => {
            setGrowthPanel("tree");
            setView("tree");
          }}
          onUpgrade={handleUpgrade}
        />
      ) : view === "tree" ? (
        <GrowthView
          save={save}
          jobId={selectedJobId}
          panel={growthPanel}
          onPanel={setGrowthPanel}
          onSelectJob={setSelectedJobId}
          onBack={activeTab === "home" ? () => setView("detail") : undefined}
          onBuy={handleBuyNode}
          onUpgrade={handleUpgrade}
        />
      ) : view === "guild" ? (
        <FacilityView
          save={save}
          category={facilityCategory}
          pending={pendingPrestige}
          onCategory={setFacilityCategory}
          onUpgrade={handleFacilityUpgrade}
          onToggleAutoAllocateExp={handleToggleAutoAllocateExp}
          onPrestige={handlePrestige}
          onEquip={handleEquipPrestige}
          onDiscard={() => setPendingPrestige(null)}
        />
      ) : view === "prestige" ? (
        <PrestigeView
          save={save}
          pending={pendingPrestige}
          onBack={() => setView("grid")}
          onPrestige={handlePrestige}
          onEquip={handleEquipPrestige}
          onDiscard={() => setPendingPrestige(null)}
        />
      ) : (
        <RecordView save={save} />
      )}

      <footer className="bottom-tabs" aria-label="メインメニュー">
        <button className={activeTab === "home" ? "active" : ""} onClick={() => switchTab("home")}>
          <span>戦</span>
          ホーム
        </button>
        <button className={activeTab === "growth" ? "active" : ""} onClick={() => switchTab("growth")}>
          <span>育</span>
          育成
        </button>
        <button className={activeTab === "facility" ? "active" : ""} onClick={() => switchTab("facility")}>
          <span>拠</span>
          施設
        </button>
        <button className={activeTab === "record" ? "active" : ""} onClick={() => switchTab("record")}>
          <span>記</span>
          記録
        </button>
      </footer>
    </main>
  );
}

function GridView({
  save,
  unlockedCount,
  selectedJobId,
  page,
  pageCount,
  onSelect,
  onPrevPage,
  onNextPage,
  onHire
}: {
  save: SaveData;
  unlockedCount: number;
  selectedJobId: JobId;
  page: number;
  pageCount: number;
  onSelect: (jobId: JobId) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
  onHire: (jobId: JobId) => void;
}) {
  const hireTargets = JOB_ORDER.filter((jobId) => JOBS[jobId].unlock.kind === "gold" && !save.jobs[jobId].unlocked);
  const unlockedJobs = JOB_ORDER.filter((jobId) => save.jobs[jobId].unlocked);
  const visibleJobs = unlockedJobs.slice(page * GRID_PAGE_SIZE, page * GRID_PAGE_SIZE + GRID_PAGE_SIZE);

  return (
    <section className="screen">
      <div className="screen-meta">
        <span>
          ギルド {unlockedCount}/{JOB_ORDER.length}
        </span>
        <span>所持 {formatNumber(save.gold)} G</span>
      </div>

      <div className="grid-pager">
        <button onClick={onPrevPage} disabled={pageCount <= 1} aria-label="前のグリッドページ">
          ‹
        </button>
        <div>
          <strong>ギルド編成</strong>
          <span>PAGE {page + 1}/{pageCount} / 累計 {formatNumber(save.totalGold)} G</span>
        </div>
        <button onClick={onNextPage} disabled={pageCount <= 1} aria-label="次のグリッドページ">
          ›
        </button>
      </div>

      <GlobalBuffStrip save={save} />

      <div className="battle-grid">
        {visibleJobs.map((jobId) => {
          const job = save.jobs[jobId];
          return <JobCell key={jobId} save={save} jobId={jobId} selected={selectedJobId === jobId} onClick={() => onSelect(jobId)} />;
        })}
      </div>

      {hireTargets.length > 0 ? (
        <div className="hire-strip">
          <div className="section-label">人材募集</div>
          <div className="hire-actions">
            {hireTargets.map((jobId) => {
              const cost = JOBS[jobId].unlock.goldCost ?? 0;
              return (
                <button key={jobId} className="hire-button" disabled={save.gold < cost} onClick={() => onHire(jobId)}>
                  <CharacterVisual jobId={jobId} speed={0.8} icon={JOBS[jobId].icon} attackCount={0} locked />
                  <strong>{JOBS[jobId].name}</strong>
                  <small>{formatNumber(cost)} G</small>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function GlobalBuffStrip({ save }: { save: SaveData }) {
  const effective = computeEffectiveGlobalMultipliers(save);
  const villager = save.jobs.villager;
  const cheerActive = (villager.cheerActiveTimer ?? 0) > 0;
  const cheerAttack = cheerActive ? villager.cheerAttackMultiplier ?? 1 : 1;
  const cheerSpeed = cheerActive ? villager.cheerSpeedMultiplier ?? 1 : 1;
  const buffs = [
    { label: "EXP", value: effective.exp, active: effective.exp > 1 },
    { label: "Gold", value: effective.gold, active: effective.gold > 1 },
    { label: "攻撃", value: effective.attack, active: effective.attack > 1 },
    { label: "速度", value: effective.speed, active: effective.speed > 1 },
    { label: "応援攻", value: cheerAttack, active: cheerAttack > 1, timer: Math.ceil(villager.cheerActiveTimer ?? 0) },
    { label: "応援速", value: cheerSpeed, active: cheerSpeed > 1, timer: Math.ceil(villager.cheerActiveTimer ?? 0) }
  ];

  return (
    <div className="global-buff-strip" aria-label="全体効果">
      <div className="global-buff-title">
        <strong>全体効果</strong>
        <span>{buffs.some((buff) => buff.active) ? "有効" : "なし"}</span>
      </div>
      <div className="global-buff-list">
        {buffs.map((buff) => (
          <span key={buff.label} className={buff.active ? "active" : ""}>
            {buff.label} x{buff.value.toFixed(2)}
            {buff.timer ? <small>{buff.timer}s</small> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function JobCell({
  save,
  jobId,
  selected,
  onClick
}: {
  save: SaveData;
  jobId: JobId;
  selected: boolean;
  onClick: () => void;
}) {
  const job = save.jobs[jobId];
  const def = JOBS[jobId];
  const stats = computeStats(job, computeEffectiveGlobalMultipliers(save));
  const targetHp = job.mode === "boss" ? "BOSS" : `${job.mobsKilled}/${mobsRequired(jobId, job.stage)}`;
  const hpPercent = getHpPercent(save, jobId);

  return (
    <button className={`job-cell ${selected ? "selected" : ""}`} style={{ "--job-color": def.color } as CSSProperties} onClick={onClick}>
      <div className="cell-head">
        <span>{def.name}</span>
        <small className="stage-badge">ST.{job.stage}</small>
      </div>
      <div className="cell-battle">
        <CharacterVisual
          jobId={jobId}
          speed={stats.speed}
          icon={def.icon}
          attackCount={job.attackCount ?? 0}
          attackKind={combatEffectFor(jobId, job.lastAttackKind ?? "normal")}
          skillRow={job.lastSkillRow ?? null}
        />
        <EnemyVisual stage={job.stage} boss={job.mode === "boss"} attackCount={job.attackCount ?? 0} compact />
      </div>
      <div className="hp-track">
        <div className="hp-fill" style={{ width: `${hpPercent}%` }} />
      </div>
      <div className="cell-foot">
        <span>{targetHp}</span>
        <span>DPS {formatNumber(stats.expectedDps)}</span>
      </div>
    </button>
  );
}

function DetailView({
  save,
  jobId,
  onBack,
  onTree,
  onUpgrade
}: {
  save: SaveData;
  jobId: JobId;
  onBack: () => void;
  onTree: () => void;
  onUpgrade: (stat: StatId) => void;
}) {
  const job = save.jobs[jobId];
  const def = JOBS[jobId];
  const stats = computeStats(job, computeEffectiveGlobalMultipliers(save));
  const statRows: Array<{ id: StatId; label: string; value: string }> = [
    { id: "attack", label: "攻撃力", value: formatNumber(stats.attack) },
    { id: "speed", label: "攻撃速度", value: stats.speed.toFixed(2) },
    { id: "critRate", label: "クリ率", value: formatPercent(stats.critRate) },
    { id: "critDamage", label: "クリダメ", value: `${stats.critDamage.toFixed(2)}x` }
  ];

  return (
    <section className="screen detail-screen">
      <div className="nav-row">
        <button className="text-button" onClick={onBack}>
          戻る
        </button>
        <strong style={{ color: def.color }}>{def.name}</strong>
        <button className="text-button gold" onClick={onTree}>
          ツリー
        </button>
      </div>

      <div className="duel-stage" style={{ "--job-color": def.color } as CSSProperties}>
        <CharacterVisual
          jobId={jobId}
          speed={stats.speed}
          icon={def.icon}
          attackCount={job.attackCount ?? 0}
          attackKind={combatEffectFor(jobId, job.lastAttackKind ?? "normal")}
          skillRow={job.lastSkillRow ?? null}
          large
        />
        <EnemyVisual stage={job.stage} boss={job.mode === "boss"} attackCount={job.attackCount ?? 0} />
        {(job.attackCount ?? 0) > 0 ? (
          <DamageNumber key={job.attackCount} value={job.lastDamage ?? 0} critical={(job.lastAttackKind ?? "normal") === "crit"} />
        ) : null}
        <div className="hp-track wide">
          <div className="hp-fill" style={{ width: `${getHpPercent(save, jobId)}%` }} />
        </div>
        <div className="battle-caption">
          {job.mode === "boss" ? `ボス戦 残り ${Math.ceil(job.bossTimer)} 秒` : `雑魚ラッシュ ${job.mobsKilled}/${mobsRequired(jobId, job.stage)}`}
        </div>
      </div>

      <div className="resource-row">
        <span>EXP {formatNumber(job.exp)}</span>
        <span>ボス通貨 {formatNumber(job.bossCurrency)}</span>
        <span>DPS {formatNumber(stats.expectedDps)}</span>
      </div>

      {(job.gutsChance ?? 0) > 0 || job.punchInterval !== null || job.cheerInterval !== null || Object.keys(job.skillTimers ?? {}).length > 0 ? (
        <div className="skill-status-row">
          {(job.gutsChance ?? 0) > 0 ? <span>根性 {formatPercent(job.gutsChance ?? 0)}</span> : null}
          {job.punchInterval !== null ? (
            <span>
              気合パンチ {job.punchInterval}s x{job.punchMultiplier}
            </span>
          ) : null}
          {job.cheerInterval !== null ? (
            <span>
              応援 {job.cheerInterval}s / {Math.ceil(job.cheerActiveTimer)}s
            </span>
          ) : null}
          {Object.keys(job.skillTimers ?? {}).length > 0 ? <span>技オート {Object.keys(job.skillTimers ?? {}).length}</span> : null}
        </div>
      ) : null}

      <div className="upgrade-grid">
        {statRows.map((row) => {
          const cost = upgradeCost(job.levels[row.id]);
          return (
            <button key={row.id} className="upgrade-button" disabled={job.exp < cost} onClick={() => onUpgrade(row.id)}>
              <span>{row.label} Lv.{job.levels[row.id]}</span>
              <strong>{row.value}</strong>
              <small>EXP {formatNumber(cost)}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SkillTreeView({
  save,
  jobId,
  onBack,
  onBuy
}: {
  save: SaveData;
  jobId: JobId;
  onBack?: () => void;
  onBuy: (node: SkillNode, selected?: JobId) => void;
}) {
  const tree = save.skillTrees[jobId];
  const job = save.jobs[jobId];
  const nodes = SKILL_TREES[jobId] ?? [];
  const wrapperClass = onBack ? "screen" : "tree-panel";

  return (
    <section className={wrapperClass}>
      <div className="nav-row">
        {onBack ? (
          <button className="text-button" onClick={onBack}>
            戻る
          </button>
        ) : (
          <span className="nav-spacer" />
        )}
        <strong>{JOBS[jobId].name} スキルツリー</strong>
        <span className="mini-currency">{formatNumber(job.bossCurrency)} BC</span>
      </div>

      {nodes.some((node) => node.layout) ? <SkillTreeMap nodes={nodes} tree={tree} job={job} onBuy={onBuy} /> : null}
      {!nodes.some((node) => node.layout) ? (
      <div className="tree-list">
        {nodes.length === 0 ? (
          <div className="empty-panel">この職業のツリーはまだ準備中です</div>
        ) : null}
        {nodes.map((node) => {
          const purchased = tree.purchased.includes(node.id);
          const available = !purchased && node.requires.every((required) => tree.purchased.includes(required)) && job.bossCurrency >= node.cost;
          return (
            <div key={node.id} className={`tree-node ${node.type} ${purchased ? "purchased" : available ? "available" : ""}`}>
              <div>
                <strong>
                  <span className="node-icon">{nodeIcon(node.type)}</span>
                  {node.name}
                </strong>
                <p>{node.description}</p>
                <small>Cost {node.cost}</small>
              </div>
              {node.effect.kind === "jobUnlock" && available ? (
                <div className="choice-row">
                  {node.effect.options
                    .filter((option) => !Object.values(tree.selections).includes(option))
                    .map((option) => (
                      <button key={option} onClick={() => onBuy(node, option)}>
                        {JOBS[option].name}
                      </button>
                    ))}
                </div>
              ) : (
                <button disabled={!available} onClick={() => onBuy(node)}>
                  {purchased ? "取得済" : "取得"}
                </button>
              )}
            </div>
          );
        })}
      </div>
      ) : null}
    </section>
  );
}

function GrowthView({
  save,
  jobId,
  panel,
  onPanel,
  onSelectJob,
  onBack,
  onBuy,
  onUpgrade
}: {
  save: SaveData;
  jobId: JobId;
  panel: GrowthPanel;
  onPanel: (panel: GrowthPanel) => void;
  onSelectJob: (jobId: JobId) => void;
  onBack?: () => void;
  onBuy: (node: SkillNode, selected?: JobId) => void;
  onUpgrade: (stat: StatId) => void;
}) {
  const unlockedJobs = JOB_ORDER.filter((id) => save.jobs[id].unlocked);

  return (
    <section className="screen growth-screen">
      <div className="job-selector">
        {unlockedJobs.map((id) => (
          <button key={id} className={id === jobId ? "active" : ""} onClick={() => onSelectJob(id)}>
            <CharacterVisual jobId={id} speed={0.8} icon={JOBS[id].icon} attackCount={0} />
            <span>{JOBS[id].name}</span>
          </button>
        ))}
      </div>
      <div className="growth-panel-tabs">
        <button className={panel === "stats" ? "active" : ""} onClick={() => onPanel("stats")}>能力</button>
        <button className={panel === "upgrade" ? "active" : ""} onClick={() => onPanel("upgrade")}>強化</button>
        <button className={panel === "tree" ? "active" : ""} onClick={() => onPanel("tree")}>ツリー</button>
        <button className={panel === "skills" ? "active" : ""} onClick={() => onPanel("skills")}>技</button>
        <button className={panel === "branch" ? "active" : ""} onClick={() => onPanel("branch")}>派生</button>
      </div>
      <div className="growth-content">
        {panel === "stats" ? <StatsPanel save={save} jobId={jobId} /> : null}
        {panel === "upgrade" ? <UpgradePanel save={save} jobId={jobId} onUpgrade={onUpgrade} /> : null}
        {panel === "tree" ? <SkillTreeView save={save} jobId={jobId} onBack={onBack} onBuy={onBuy} /> : null}
        {panel === "skills" ? <SkillPanel save={save} jobId={jobId} /> : null}
        {panel === "branch" ? <BranchPanel save={save} jobId={jobId} /> : null}
      </div>
    </section>
  );
}

function StatsPanel({ save, jobId }: { save: SaveData; jobId: JobId }) {
  const job = save.jobs[jobId];
  const stats = computeStats(job, computeEffectiveGlobalMultipliers(save));
  return (
    <div className="growth-card-list">
      <div className="screen-meta">
        <span>{JOBS[jobId].name} 能力</span>
        <span>ST.{job.stage}</span>
      </div>
      <div className="stat-grid">
        <InfoCard title="攻撃力" value={formatNumber(stats.attack)} body={`Lv.${job.levels.attack} / DPS ${formatNumber(stats.expectedDps)}`} />
        <InfoCard title="攻撃速度" value={stats.speed.toFixed(2)} body={`Lv.${job.levels.speed} / 1秒あたりの攻撃回数`} />
        <InfoCard title="クリ率" value={formatPercent(stats.critRate)} body={`Lv.${job.levels.critRate} / 金ダメージ発生率`} />
        <InfoCard title="クリダメ" value={`${stats.critDamage.toFixed(2)}x`} body={`Lv.${job.levels.critDamage} / クリティカル倍率`} />
      </div>
      <div className="resource-row">
        <span>EXP {formatNumber(job.exp)}</span>
        <span>BC {formatNumber(job.bossCurrency)}</span>
      </div>
    </div>
  );
}

function UpgradePanel({ save, jobId, onUpgrade }: { save: SaveData; jobId: JobId; onUpgrade: (stat: StatId) => void }) {
  const job = save.jobs[jobId];
  const stats = computeStats(job, computeEffectiveGlobalMultipliers(save));
  const statRows: Array<{ id: StatId; label: string; value: string }> = [
    { id: "attack", label: "攻撃力", value: formatNumber(stats.attack) },
    { id: "speed", label: "攻撃速度", value: stats.speed.toFixed(2) },
    { id: "critRate", label: "クリ率", value: formatPercent(stats.critRate) },
    { id: "critDamage", label: "クリダメ", value: `${stats.critDamage.toFixed(2)}x` }
  ];

  return (
    <>
      <div className="screen-meta">
        <span>{JOBS[jobId].name} 強化</span>
        <span>EXP {formatNumber(job.exp)}</span>
      </div>
      <div className="upgrade-grid">
        {statRows.map((row) => {
          const cost = upgradeCost(job.levels[row.id]);
          return (
            <button key={row.id} className="upgrade-button" disabled={job.exp < cost} onClick={() => onUpgrade(row.id)}>
              <span>{row.label} Lv.{job.levels[row.id]}</span>
              <strong>{row.value}</strong>
              <small>EXP {formatNumber(cost)}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}

function SkillPanel({ save, jobId }: { save: SaveData; jobId: JobId }) {
  const tree = save.skillTrees[jobId];
  const skillNodes = (SKILL_TREES[jobId] ?? []).filter((node) => node.type === "active" || node.type === "passive");

  return (
    <div className="skill-card-list">
      {skillNodes.length === 0 ? <InfoCard title={`${JOBS[jobId].name}の技`} value="準備中" body="この職業の技ノードは今後追加予定です。" /> : null}
      {skillNodes.map((node) => (
        <SkillPreviewCard
          key={node.id}
          jobId={jobId}
          title={node.name}
          learned={tree.purchased.includes(node.id)}
          body={node.description}
          effect={skillPreviewEffect(jobId, node)}
          skillRow={sheetSkillRow(node)}
        />
      ))}
    </div>
  );
}

function skillPreviewEffect(jobId: JobId, node: SkillNode): SkillPreviewEffect {
  const sheetRow = sheetSkillRow(node);
  if (sheetRow !== undefined && JOB_SPRITES[jobId]?.effectsUrl) return "sheet-skill";
  if (node.id.includes("punch")) return "punch";
  if (node.id.includes("cheer")) return "cheer";
  if (jobId === "warrior") return "sword";
  if (jobId === "mage") return "fire";
  if (jobId === "archer" || jobId === "thief") return "wind";
  if (jobId === "priest" || jobId === "knight") return "holy";
  if (jobId === "blacksmith") return "fire";
  return "aura";
}

function sheetSkillRow(node: SkillNode): number | undefined {
  const key = node.id.split(".")[1];
  if (key === "skill_1") return 0;
  if (key === "skill_2") return 1;
  if (key === "skill_3") return 2;
  if (key === "skill_4") return 3;
  if (key === "special") return 4;
  return undefined;
}

type SkillPreviewEffect = "punch" | "cheer" | "aura" | "sword" | "fire" | "wind" | "holy" | "sheet-skill";
type AttackEffectKind = "normal" | "crit" | "punch" | "guts" | "skill" | "sword" | "fire" | "wind" | "holy" | "aura";

function combatEffectFor(jobId: JobId, attackKind: JobState["lastAttackKind"]): AttackEffectKind {
  if (attackKind === "skill") return "skill";
  if (jobId === "villager" && attackKind === "punch") return "punch";
  return "normal";
}

function spriteSheetBounds(sprite: JobSpriteConfig | undefined, sheet: "base" | "skills" | "effects"): SpriteSheetBounds | undefined {
  if (!sprite?.folder) return undefined;
  const bounds = SPRITE_FRAME_BOUNDS as Record<string, Partial<Record<"base" | "skills" | "effects", SpriteSheetBounds>>>;
  return bounds[sprite.folder]?.[sheet];
}

function croppedSpriteLayout({
  sheet,
  imageUrl,
  row,
  frame,
  targetSize,
  fallbackColumns,
  fallbackRows
}: {
  sheet: SpriteSheetBounds | undefined;
  imageUrl: string;
  row: number;
  frame: number;
  targetSize: number;
  fallbackColumns: number;
  fallbackRows: number;
}): { frameStyle: CSSProperties; imageStyle?: CSSProperties; imageUrl?: string } {
  if (!sheet) {
    const x = fallbackColumns <= 1 ? 0 : (frame / (fallbackColumns - 1)) * 100;
    const y = fallbackRows <= 1 ? 0 : (row / (fallbackRows - 1)) * 100;
    return {
      frameStyle: {
        backgroundImage: `url("${imageUrl}")`,
        backgroundPosition: `${x}% ${y}%`,
        backgroundSize: `${fallbackColumns * 100}% ${fallbackRows * 100}%`
      }
    };
  }

  const safeRow = Math.max(0, Math.min(sheet.rows - 1, row));
  const safeFrame = Math.max(0, Math.min(sheet.columns - 1, frame));
  const bounds = sheet.frames[safeRow]?.[safeFrame];
  if (!bounds) {
    return {
      frameStyle: {
        backgroundImage: `url("${imageUrl}")`,
        backgroundSize: `${fallbackColumns * 100}% ${fallbackRows * 100}%`
      }
    };
  }

  const cellW = sheet.width / sheet.columns;
  const cellH = sheet.height / sheet.rows;
  const rowFrames = sheet.frames[safeRow] ?? [];
  const rowHeight = Math.max(...rowFrames.map((item) => item.h), bounds.h, 1);
  const scale = (targetSize * 0.92) / rowHeight;
  const anchorOffset = (bounds.anchorX - bounds.x) * scale;
  const footOffset = (bounds.footY - bounds.y) * scale;
  const scaledWidth = bounds.w * scale;
  const scaledHeight = bounds.h * scale;
  const sourceX = safeFrame * cellW + bounds.x;
  const sourceY = safeRow * cellH + bounds.y;

  return {
    frameStyle: {
      width: `${scaledWidth}px`,
      height: `${scaledHeight}px`,
      left: `calc(50% - ${anchorOffset}px)`,
      bottom: `${-(scaledHeight - footOffset)}px`,
      overflow: "hidden"
    },
    imageStyle: {
      position: "absolute",
      left: `${-sourceX * scale}px`,
      top: `${-sourceY * scale}px`,
      width: `${sheet.width * scale}px`,
      height: `${sheet.height * scale}px`,
      maxWidth: "none"
    },
    imageUrl
  };
}

function SkillPreviewCard({
  jobId,
  title,
  learned,
  body,
  effect,
  skillRow
}: {
  jobId: JobId;
  title: string;
  learned: boolean;
  body: string;
  effect: SkillPreviewEffect;
  skillRow?: number;
}) {
  const sprite = JOB_SPRITES[jobId];
  const sheetSkillStyle =
    skillRow === undefined || !sprite?.skillsUrl
      ? undefined
      : ({
          "--skill-row-pos": `${(skillRow / 4) * 100}%`,
          "--skill-image": `url("${sprite.skillsUrl}")`,
          "--effect-image": `url("${sprite.effectsUrl ?? sprite.skillsUrl}")`
        } as CSSProperties);
  return (
    <div className={`skill-preview-card ${learned ? "learned" : ""}`}>
      <div className="skill-preview-stage">
        <div className="preview-caster">
          {sheetSkillStyle ? (
            <div className="sheet-skill-caster">
              <div className="sheet-skill-sprite" style={sheetSkillStyle} />
            </div>
          ) : (
            <CharacterVisual jobId={jobId} speed={1} icon={JOBS[jobId].icon} attackCount={learned ? 1 : 0} attackKind="normal" />
          )}
        </div>
        <div className={`preview-projectile ${effect}`} />
        <div className="preview-target" />
        <div className={`preview-impact ${effect}`} style={sheetSkillStyle} />
      </div>
      <div>
        <strong>{title}</strong>
        <p>{body}</p>
        <small>{learned ? "習得済み" : "未習得"}</small>
      </div>
    </div>
  );
}

function BranchPanel({ save, jobId }: { save: SaveData; jobId: JobId }) {
  const treeNodes = Object.values(SKILL_TREES).flat();
  const branchTargets = JOB_ORDER.filter((targetId) => {
    const unlock = JOBS[targetId].unlock;
    return unlock.kind === "soul" && (unlock.soulNodes ?? []).some((nodeId) => nodeId.startsWith(`${jobId}.`));
  });
  const villagerUnlockNodes = (SKILL_TREES.villager ?? []).filter((node) => node.type === "jobUnlock");

  if (jobId === "villager") {
    return (
      <div className="growth-card-list">
        {villagerUnlockNodes.map((node) => {
          const selected = save.skillTrees.villager.selections[node.id];
          const purchased = save.skillTrees.villager.purchased.includes(node.id);
          return (
            <InfoCard
              key={node.id}
              title={node.name}
              value={selected ? JOBS[selected].name : purchased ? "選択待ち" : "未到達"}
              body={node.description}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="growth-card-list">
      {branchTargets.length === 0 ? (
        <InfoCard title={`${JOBS[jobId].name}の派生`} value="なし" body="この職業を条件にする派生職はまだありません。" />
      ) : null}
      {branchTargets.map((targetId) => {
        const requirements = JOBS[targetId].unlock.soulNodes ?? [];
        const purchased = requirements.filter((nodeId) => save.skillTrees[nodeId.split(".")[0] as JobId]?.purchased.includes(nodeId));
        const labels = requirements.map((nodeId) => {
          const node = treeNodes.find((candidate) => candidate.id === nodeId);
          const owner = node?.jobId;
          const done = owner ? save.skillTrees[owner].purchased.includes(nodeId) : false;
          return `${done ? "済" : "未"} ${node ? `${JOBS[node.jobId].name}:${node.name}` : nodeId}`;
        });

        return (
          <InfoCard
            key={targetId}
            title={`${JOBS[jobId].name} → ${JOBS[targetId].name}`}
            value={save.jobs[targetId].unlocked ? "解放済" : `${purchased.length}/${requirements.length}`}
            body={labels.join(" / ")}
          />
        );
      })}
    </div>
  );
}

function InfoCard({ title, value, body }: { title: string; value: string; body: string }) {
  return (
    <div className="info-card">
      <div>
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
      <span>{value}</span>
    </div>
  );
}

function SkillTreeMap({
  nodes,
  tree,
  job,
  onBuy
}: {
  nodes: SkillNode[];
  tree: SaveData["skillTrees"][JobId];
  job: SaveData["jobs"][JobId];
  onBuy: (node: SkillNode, selected?: JobId) => void;
}) {
  const ordered = [...nodes].sort((a, b) => (a.layout?.row ?? 0) - (b.layout?.row ?? 0));

  return (
    <div className="skill-map">
      <div className="skill-map-line" />
      {ordered.map((node) => {
        const purchased = tree.purchased.includes(node.id);
        const available = !purchased && node.requires.every((required) => tree.purchased.includes(required)) && job.bossCurrency >= node.cost;
        const reachable = !purchased && node.requires.every((required) => tree.purchased.includes(required));
        const lane = node.layout?.lane ?? "trunk";
        const row = node.layout?.row ?? 1;
        const style = {
          gridColumn: lane === "left" ? "1" : lane === "right" ? "3" : "2",
          gridRow: row
        } as CSSProperties;

        return (
          <div
            key={node.id}
            className={`map-node ${lane} ${node.type} ${purchased ? "purchased" : available ? "available" : reachable ? "reachable" : ""}`}
            style={style}
          >
            <div className="map-node-icon">{nodeIcon(node.type)}</div>
            <strong>{node.name}</strong>
            <p>{node.description}</p>
            <small>{skillNodeGroupLabel(node)} / BC {node.cost}</small>
            {node.effect.kind === "jobUnlock" && available ? (
              <div className="choice-row">
                {node.effect.options
                  .filter((option) => !Object.values(tree.selections).includes(option))
                  .map((option) => (
                    <button key={option} onClick={() => onBuy(node, option)}>
                      {JOBS[option].name}
                    </button>
                  ))}
              </div>
            ) : (
              <button disabled={!available} onClick={() => onBuy(node)}>
                {purchased ? "取得済" : reachable ? "取得" : "未到達"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function skillNodeGroupLabel(node: SkillNode): string {
  if (node.layout?.group) return node.layout.group;
  switch (node.type) {
    case "statMultiplier":
      return "基礎";
    case "globalMultiplier":
      return "共通";
    case "jobUnlock":
      return "仲間";
    case "passive":
      return "常時";
    case "active":
      return "技";
    case "soul":
      return "魂";
    default:
      return "強化";
  }
}

function nodeIcon(type: SkillNode["type"]): string {
  switch (type) {
    case "statMultiplier":
      return "強";
    case "globalMultiplier":
      return "全";
    case "jobUnlock":
      return "職";
    case "passive":
      return "技";
    case "active":
      return "奥";
    case "soul":
      return "魂";
    default:
      return "・";
  }
}

function GuildView({
  save,
  onBack,
  onUpgrade
}: {
  save: SaveData;
  onBack?: () => void;
  onUpgrade: (id: keyof SaveData["guild"]["facilities"]) => void;
}) {
  const facilities = save.guild?.facilities ?? createInitialSave().guild.facilities;
  return (
    <section className="screen">
      <div className="nav-row">
        {onBack ? (
          <button className="text-button" onClick={onBack}>
            戻る
          </button>
        ) : (
          <span className="nav-spacer" />
        )}
        <strong>ギルド施設</strong>
        <span className="mini-currency">{formatNumber(save.gold)} G</span>
      </div>

      <div className="facility-list">
        {(Object.keys(FACILITIES) as Array<keyof typeof FACILITIES>).map((id) => {
          const level = facilities[id] ?? 0;
          const cost = facilityCost(id, level);
          const facility = FACILITIES[id];
          return (
            <div key={id} className="facility-card">
              <div>
                <strong>{facility.name} Lv.{level}</strong>
                <p>{facility.description}</p>
                <small>{facilityEffectLabel(id, level)} → {facilityEffectLabel(id, level + 1)}</small>
              </div>
              <button disabled={save.gold < cost} onClick={() => onUpgrade(id)}>
                {formatNumber(cost)} G
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function FacilityView({
  save,
  category,
  pending,
  onCategory,
  onUpgrade,
  onToggleAutoAllocateExp,
  onPrestige,
  onEquip,
  onDiscard
}: {
  save: SaveData;
  category: FacilityCategory;
  pending: { jobId: JobId; roll: PrestigeRoll } | null;
  onCategory: (category: FacilityCategory) => void;
  onUpgrade: (id: keyof SaveData["guild"]["facilities"]) => void;
  onToggleAutoAllocateExp: () => void;
  onPrestige: (jobId: JobId) => void;
  onEquip: (slotIndex: number) => void;
  onDiscard: () => void;
}) {
  return (
    <section className="screen facility-screen">
      <div className="section-tabs two">
        <button className={category === "guild" ? "active" : ""} onClick={() => onCategory("guild")}>ギルド</button>
        <button className={category === "prestige" ? "active" : ""} onClick={() => onCategory("prestige")}>転生</button>
      </div>
      {category === "guild" ? <GuildPanel save={save} onUpgrade={onUpgrade} onToggleAutoAllocateExp={onToggleAutoAllocateExp} /> : null}
      {category === "prestige" ? (
        <PrestigePanel save={save} pending={pending} onPrestige={onPrestige} onEquip={onEquip} onDiscard={onDiscard} />
      ) : null}
    </section>
  );
}

function GuildPanel({
  save,
  onUpgrade,
  onToggleAutoAllocateExp
}: {
  save: SaveData;
  onUpgrade: (id: keyof SaveData["guild"]["facilities"]) => void;
  onToggleAutoAllocateExp: () => void;
}) {
  const facilities = save.guild?.facilities ?? createInitialSave().guild.facilities;
  const autoEnabled = save.guild?.autoAllocateExp ?? false;
  return (
    <>
      <div className="screen-meta">
        <span>ギルド施設</span>
        <span>{formatNumber(save.gold)} G</span>
      </div>
      <div className="facility-card automation-card">
        <div>
          <strong>自動経験値振り {autoEnabled ? "ON" : "OFF"}</strong>
          <p>解放済み職業のEXPを、各職業内で一番安い能力から自動で強化します。</p>
          <small>攻撃力 / 攻撃速度 / クリ率 / クリダメを安い順に購入</small>
        </div>
        <button className={autoEnabled ? "active" : ""} onClick={onToggleAutoAllocateExp}>
          {autoEnabled ? "停止" : "開始"}
        </button>
      </div>
      <div className="facility-list">
        {(Object.keys(FACILITIES) as Array<keyof typeof FACILITIES>).map((id) => {
          const level = facilities[id] ?? 0;
          const cost = facilityCost(id, level);
          const facility = FACILITIES[id];
          return (
            <div key={id} className="facility-card">
              <div>
                <strong>{facility.name} Lv.{level}</strong>
                <p>{facility.description}</p>
                <small>{facilityEffectLabel(id, level)} → {facilityEffectLabel(id, level + 1)}</small>
              </div>
              <button disabled={save.gold < cost} onClick={() => onUpgrade(id)}>
                {formatNumber(cost)} G
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

function PrestigeView({
  save,
  pending,
  onBack,
  onPrestige,
  onEquip,
  onDiscard
}: {
  save: SaveData;
  pending: { jobId: JobId; roll: PrestigeRoll } | null;
  onBack: () => void;
  onPrestige: (jobId: JobId) => void;
  onEquip: (slotIndex: number) => void;
  onDiscard: () => void;
}) {
  return (
    <section className="screen">
      <div className="nav-row">
        <button className="text-button" onClick={onBack}>
          戻る
        </button>
        <strong>転生ガチャ</strong>
        <span className="mini-currency">{formatNumber(save.gold)} G</span>
      </div>

      <PrestigePanel save={save} pending={pending} onPrestige={onPrestige} onEquip={onEquip} onDiscard={onDiscard} />
    </section>
  );
}

function PrestigePanel({
  save,
  pending,
  onPrestige,
  onEquip,
  onDiscard
}: {
  save: SaveData;
  pending: { jobId: JobId; roll: PrestigeRoll } | null;
  onPrestige: (jobId: JobId) => void;
  onEquip: (slotIndex: number) => void;
  onDiscard: () => void;
}) {
  return (
    <>
      {pending ? (
        <div className="prestige-result">
          <div className={`rarity rarity-${pending.roll.rarity}`}>{"★".repeat(pending.roll.rarity)}</div>
          <strong>{pending.roll.label}</strong>
          <p>{prestigeRollText(pending.roll)}</p>
          <div className="slot-actions">
            {save.jobs[pending.jobId].prestige.slots.map((slot, index) => (
              <button key={index} onClick={() => onEquip(index)}>
                枠{index + 1}{slot ? ` 上書き: ${slot.label}` : " 空き"}
              </button>
            ))}
          </div>
          <button className="text-button" onClick={onDiscard}>捨てる</button>
        </div>
      ) : null}

      <div className="prestige-list">
        {JOB_ORDER.filter((jobId) => save.jobs[jobId].unlocked).map((jobId) => {
          const job = save.jobs[jobId];
          const cost = prestigeBookCost(job.prestige.count);
          const ready = canPrestige(save, jobId);
          return (
            <div key={jobId} className="prestige-card">
              <CharacterVisual jobId={jobId} speed={0.8} icon={JOBS[jobId].icon} attackCount={0} locked />
              <div>
                <strong>{JOBS[jobId].name} ST.{job.stage}</strong>
                <p>転生 {job.prestige.count}回 / {job.stage >= 50 ? "転生可能" : "ST.50で解放"}</p>
                <small>{cost === 0 ? "初回無料" : `転生の書 ${formatNumber(cost)} G`}</small>
              </div>
              <button disabled={!ready || pending !== null} onClick={() => onPrestige(jobId)}>
                転生
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

function RecordView({ save }: { save: SaveData }) {
  const unlockedJobs = JOB_ORDER.filter((jobId) => save.jobs[jobId].unlocked);
  const topStage = Math.max(...unlockedJobs.map((jobId) => save.jobs[jobId].stage));
  const totalPrestige = unlockedJobs.reduce((sum, jobId) => sum + save.jobs[jobId].prestige.count, 0);

  return (
    <section className="screen">
      <div className="screen-meta">
        <span>冒険記録</span>
        <span>最高 ST.{topStage}</span>
      </div>

      <div className="growth-card-list">
        <InfoCard title="累計Gold" value={`${formatNumber(save.totalGold)} G`} body="これまでに獲得したGoldの累計です。" />
        <InfoCard title="解放職業" value={`${unlockedJobs.length}/${JOB_ORDER.length}`} body="ギルドに加入済みの職業数です。" />
        <InfoCard title="転生回数" value={`${totalPrestige}回`} body="全職業の転生回数合計です。" />
        <InfoCard title="設定" value="準備中" body="サウンド、通知、データ管理などはここにまとめます。" />
      </div>

      <div className="section-label record-label">職業記録</div>
      <div className="job-record-list">
        {unlockedJobs.map((jobId) => {
          const job = save.jobs[jobId];
          const stats = computeStats(job, computeEffectiveGlobalMultipliers(save));
          return (
            <div key={jobId} className="job-record-card" style={{ "--job-color": JOBS[jobId].color } as CSSProperties}>
              <CharacterVisual jobId={jobId} speed={0.8} icon={JOBS[jobId].icon} attackCount={0} />
              <div>
                <strong>{JOBS[jobId].name}</strong>
                <p>ST.{job.stage} / DPS {formatNumber(stats.expectedDps)}</p>
              </div>
              <span>転生 {job.prestige.count}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function prestigeRollText(roll: PrestigeRoll): string {
  const parts = [
    roll.multipliers.attack ? `攻撃力 x${roll.multipliers.attack.toFixed(2)}` : "",
    roll.multipliers.speed ? `攻撃速度 x${roll.multipliers.speed.toFixed(2)}` : "",
    roll.additions.critRate ? `クリ率 +${formatPercent(roll.additions.critRate)}` : "",
    roll.additions.critDamage ? `クリダメ +${roll.additions.critDamage.toFixed(2)}` : ""
  ].filter(Boolean);
  return parts.join(" / ");
}

function CharacterVisual({
  jobId,
  speed,
  icon,
  attackCount,
  attackKind = "normal",
  skillRow = null,
  large = false,
  locked = false
}: {
  jobId: JobId;
  speed: number;
  icon: string;
  attackCount: number;
  attackKind?: AttackEffectKind;
  skillRow?: number | null;
  large?: boolean;
  locked?: boolean;
}) {
  const [frame, setFrame] = useState(0);
  const [attacking, setAttacking] = useState(false);
  const [impact, setImpact] = useState(false);
  const attackTimers = useRef<number[]>([]);
  const previousAttackCount = useRef(attackCount);
  const sprite = JOB_SPRITES[jobId];

  useEffect(() => {
    if (!sprite || locked) return;

    const idle = window.setInterval(() => {
      setFrame((current) => (current + 1) % sprite.columns);
    }, 260);

    return () => {
      window.clearInterval(idle);
      attackTimers.current.forEach((timer) => window.clearTimeout(timer));
      attackTimers.current = [];
    };
  }, [locked, sprite]);

  useEffect(() => {
    if (!sprite || locked) return;
    if (attackCount === previousAttackCount.current) return;
    previousAttackCount.current = attackCount;
    attackTimers.current.forEach((timer) => window.clearTimeout(timer));
    attackTimers.current = [];
    setAttacking(true);
    setImpact(false);
    setFrame(0);

    const frameDelay = 72;
    const timers: number[] = [];
    for (let nextFrame = 1; nextFrame < sprite.columns; nextFrame += 1) {
      timers.push(window.setTimeout(() => setFrame(nextFrame), nextFrame * frameDelay));
    }
    timers.push(
      window.setTimeout(() => {
        setFrame(Math.min(sprite.columns - 1, Math.ceil(sprite.columns / 2)));
        setImpact(true);
      }, Math.max(110, Math.floor(sprite.columns * frameDelay * 0.42))),
      window.setTimeout(() => {
        setAttacking(false);
        setImpact(false);
        setFrame(0);
      }, Math.max(320, Math.min(520, 520 / Math.max(speed, 0.8))))
    );
    attackTimers.current = timers;
  }, [attackCount, locked, speed, sprite]);

  if (!sprite) {
    return <div className={large ? "large-avatar" : "avatar"}>{icon}</div>;
  }

  const row = locked ? sprite.idleRow : attacking ? sprite.attackRow : sprite.idleRow;
  const spriteLayout = croppedSpriteLayout({
    sheet: spriteSheetBounds(sprite, "base"),
    imageUrl: sprite.url,
    row,
    frame,
    targetSize: large ? 128 : 42,
    fallbackColumns: sprite.columns,
    fallbackRows: sprite.rows
  });
  const skillEffectStyle =
    attackKind === "skill" && skillRow !== null && sprite.effectsUrl
      ? ({
          "--effect-image": `url("${sprite.effectsUrl}")`,
          "--skill-row-pos": `${(skillRow / 4) * 100}%`
        } as CSSProperties)
      : undefined;

  return (
    <div className={`sprite-wrap ${large ? "large" : ""} ${locked ? "locked" : ""}`}>
      <div
        className={`job-sprite ${spriteLayout.imageUrl ? "cropped" : ""} ${attacking ? "attacking" : ""}`}
        style={spriteLayout.frameStyle}
      >
        {spriteLayout.imageUrl && spriteLayout.imageStyle ? <img src={spriteLayout.imageUrl} alt="" aria-hidden="true" style={spriteLayout.imageStyle} /> : null}
      </div>
      {impact && attackKind !== "normal" ? <div className={`attack-burst ${attackKind}`} style={skillEffectStyle} /> : null}
    </div>
  );
}

function DamageNumber({ value, critical }: { value: number; critical: boolean }) {
  if (!critical) {
    return <div className="damage-pop">{formatNumber(value)}</div>;
  }

  return (
    <div className="damage-pop damage-pop-critical" aria-label={`CRITICAL ${formatNumber(value)}`}>
      <span className="critical-label">CRITICAL</span>
      <span className="digit-row">
        {Math.floor(value)
          .toString()
          .split("")
          .map((digit, index) => (
            <span key={`${digit}-${index}`} className="damage-digit" style={{ "--digit": Number(digit) } as CSSProperties} />
          ))}
      </span>
    </div>
  );
}

function EnemyVisual({ stage, boss, attackCount, compact = false }: { stage: number; boss: boolean; attackCount: number; compact?: boolean }) {
  const [frame, setFrame] = useState(0);
  const [hit, setHit] = useState(false);
  const previousAttackCount = useRef(attackCount);
  const sprites = boss ? BOSS_SPRITES : ENEMY_SPRITES;
  const spriteUrl = sprites[Math.max(0, stage - 1) % sprites.length];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFrame((current) => (current + 1) % 4);
    }, boss ? 220 : 260);
    return () => window.clearInterval(timer);
  }, [boss]);

  useEffect(() => {
    if (attackCount === previousAttackCount.current) return;
    previousAttackCount.current = attackCount;
    setHit(true);
    const timer = window.setTimeout(() => setHit(false), 180);
    return () => window.clearTimeout(timer);
  }, [attackCount]);

  return (
    <div className={`enemy-sprite-wrap ${compact ? "compact" : ""} ${boss ? "boss" : ""} ${hit ? "hit" : ""}`}>
      <div
        className="enemy-sprite"
        style={{
          backgroundImage: `url("${spriteUrl}")`,
          backgroundPosition: `${(frame / 3) * 100}% 0`
        }}
      />
    </div>
  );
}

function getHpPercent(save: SaveData, jobId: JobId): number {
  const job = save.jobs[jobId];
  const basis = job.mode === "boss" ? bossHp(jobId, job.stage) : mobHp(jobId, job.stage);
  const max = Math.max(job.enemyHp, 1) / Math.max(basis, 0.0001);
  return Math.max(0, Math.min(100, max * 100));
}

function normalizeSave(input: SaveData): SaveData {
  const initial = createInitialSave();
  return {
    ...initial,
    ...input,
    globalMultipliers: {
      ...initial.globalMultipliers,
      ...(input.globalMultipliers ?? {})
    },
    guild: {
      ...initial.guild,
      ...(input.guild ?? {}),
      facilities: {
        ...initial.guild.facilities,
        ...(input.guild?.facilities ?? {})
      }
    },
    jobs: Object.fromEntries(
      JOB_ORDER.map((jobId) => {
        const base = initial.jobs[jobId];
        const current = input.jobs?.[jobId] ?? base;
        return [
          jobId,
          {
            ...base,
            ...current,
            levels: { ...base.levels, ...(current.levels ?? {}) },
            treeMultipliers: { ...base.treeMultipliers, ...(current.treeMultipliers ?? {}) },
            treeAdditions: { ...base.treeAdditions, ...(current.treeAdditions ?? {}) },
            prestige: {
              ...base.prestige,
              ...(current.prestige ?? {}),
              slots: current.prestige?.slots ?? base.prestige.slots
            },
            lastAttackKind: current.lastAttackKind ?? "normal",
            lastSkillRow: current.lastSkillRow ?? null,
            gutsChance: current.gutsChance ?? 0,
            punchInterval: current.punchInterval ?? null,
            punchMultiplier: current.punchMultiplier ?? 1,
            punchTimer: current.punchTimer ?? 0,
            cheerInterval: current.cheerInterval ?? null,
            cheerDuration: current.cheerDuration ?? 0,
            cheerTimer: current.cheerTimer ?? 0,
            cheerActiveTimer: current.cheerActiveTimer ?? 0,
            cheerAttackMultiplier: current.cheerAttackMultiplier ?? 1,
            cheerSpeedMultiplier: current.cheerSpeedMultiplier ?? 1,
            skillTimers: current.skillTimers ?? {}
          }
        ];
      })
    ) as SaveData["jobs"],
    skillTrees: {
      ...initial.skillTrees,
      ...(input.skillTrees ?? {})
    }
  };
}
