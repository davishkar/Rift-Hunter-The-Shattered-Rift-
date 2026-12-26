import { ACHIEVEMENTS, PROFILE_PORTRAITS, PROFILE_TITLES, getAchievementMetricValue } from './data';
import { STORY_REWARDS } from './story';
import {
  AchievementDef,
  AchievementProgress,
  GameSettings,
  LifetimeStats,
  PermanentUpgradeDef,
  PlayerProfileData,
  ProfilePortraitId,
  SAVE_VERSION,
  SaveData,
  SavedActiveRunSnapshot,
  StoryChapterId,
  StoryProgressData,
  StoryRewardDef,
} from './types';

const STORAGE_KEY = 'rift_hunter_cursed_realms_save';

const VALID_PORTRAIT_IDS = new Set<ProfilePortraitId>(PROFILE_PORTRAITS.map((p) => p.id));
const VALID_TITLE_IDS = new Set<string>(PROFILE_TITLES.map((t) => t.id));

export function createDefaultSettings(): GameSettings {
  return {
    controlScheme: 'easy',
    musicVolume: 0.45,
    sfxVolume: 0.72,
    muted: false,
    showTutorial: true,
    screenShake: true,
  };
}

export function createDefaultStats(): LifetimeStats {
  return {
    enemiesDefeated: 0,
    elitesDefeated: 0,
    bossesDefeated: 0,
    runsStarted: 0,
    runsCompleted: 0,
    runsWon: 0,
    coinsEarned: 0,
    coinsSpent: 0,
    shardsEarned: 0,
    shardsSpent: 0,
    attacksDodged: 0,
    untouchedElites: 0,
    lowHpVictory: 0,
    bestRunLevel: 1,
    bestRunRooms: 0,
    bestRunKills: 0,
    maxUpgradesInRun: 0,
    fastestBossSeconds: null,
    bestScore: 0,
    highestRoomReached: 0,
    totalPlaytimeSeconds: 0,
    challengesCompleted: 0,
  };
}

export function createDefaultPermanentUpgrades(): Record<PermanentUpgradeDef['id'], number> {
  return {
    vitality: 0,
    might: 0,
    alacrity: 0,
    precision: 0,
    aegis: 0,
    fortune: 0,
  };
}

export function createDefaultAchievements(): Record<string, AchievementProgress> {
  const map: Record<string, AchievementProgress> = {};
  for (const def of ACHIEVEMENTS) {
    map[def.id] = {
      unlocked: false,
      rewardClaimed: false,
      progress: 0,
    };
  }
  return map;
}

export function createDefaultProfile(): PlayerProfileData {
  return {
    selectedTitleId: 'rift_hunter',
    selectedPortraitId: 'hunter',
    unlockedTitleIds: ['rift_hunter'],
    unlockedPortraitIds: ['hunter'],
  };
}

export function createDefaultStory(): StoryProgressData {
  return {
    openingSeen: false,
    currentChapter: 1,
    completedMilestones: [],
    discoveredLore: [],
    encounteredGuardians: [],
    claimedRewards: [],
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    shards: 0,
    settings: createDefaultSettings(),
    permanentUpgrades: createDefaultPermanentUpgrades(),
    achievements: createDefaultAchievements(),
    discoveredRelics: [],
    stats: createDefaultStats(),
    lastSeed: null,
    tutorialCompleted: false,
    tutorialRewardClaimed: false,
    profile: createDefaultProfile(),
    story: createDefaultStory(),
    activeRun: null,
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function safeInt(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : fallback;
  return Math.max(0, n);
}

function safeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((x): x is string => typeof x === 'string' && x.length > 0)));
}

function safeNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0).map(Math.floor))
  );
}

export function sanitizeActiveRun(raw: unknown): SavedActiveRunSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const seed = safeInt(r.seed, 0);
  if (seed <= 0) return null;
  if (!r.player || typeof r.player !== 'object') return null;
  const p = r.player as Record<string, unknown>;
  const maxHp = clampNum(p.maxHp, 30, 5000, 120);
  const hp = clampNum(p.hp, 1, maxHp, maxHp);

  const activeUpgrades: Record<string, number> = {};
  if (r.activeUpgrades && typeof r.activeUpgrades === 'object') {
    for (const [k, v] of Object.entries(r.activeUpgrades as Record<string, unknown>)) {
      const n = safeInt(v, 0);
      if (n > 0) activeUpgrades[k] = Math.min(20, n);
    }
  }

  return {
    seed,
    floorNumber: Math.max(1, safeInt(r.floorNumber, 1)),
    currentRoomId: safeInt(r.currentRoomId, 0),
    totalRoomsCleared: safeInt(r.totalRoomsCleared, 0),
    score: safeInt(r.score, 0),
    comboPeak: clampNum(r.comboPeak, 1, 2.0, 1),
    kills: safeInt(r.kills, 0),
    elitesDefeated: safeInt(r.elitesDefeated, 0),
    bossesDefeatedInRun: safeInt(r.bossesDefeatedInRun, 0),
    dodgedAttacks: safeInt(r.dodgedAttacks, 0),
    elapsedSeconds: safeInt(r.elapsedSeconds, 0),
    upgradesCount: safeInt(r.upgradesCount, 0),
    activeUpgrades,
    activeRelics: safeStringArray(r.activeRelics),
    lowHpReached: Boolean(r.lowHpReached),
    player: {
      hp,
      maxHp,
      xp: safeInt(p.xp, 0),
      xpToNext: Math.max(20, safeInt(p.xpToNext, 60)),
      level: Math.max(1, safeInt(p.level, 1)),
      coins: safeInt(p.coins, 0),
      damage: clampNum(p.damage, 5, 5000, 24),
      attackSpeed: clampNum(p.attackSpeed, 0.5, 10, 1.85),
      critChance: clampNum(p.critChance, 0, 0.95, 0.1),
      critMultiplier: clampNum(p.critMultiplier, 1.1, 6, 1.75),
      moveSpeed: clampNum(p.moveSpeed, 120, 600, 268),
      defense: clampNum(p.defense, 0, 200, 2),
      pickupRange: clampNum(p.pickupRange, 40, 500, 112),
      lifeSteal: clampNum(p.lifeSteal, 0, 0.6, 0),
      penetration: safeInt(p.penetration, 0),
      eliteBonus: clampNum(p.eliteBonus, 0, 5, 0),
      regenPerSec: clampNum(p.regenPerSec, 0, 40, 0),
      dodgeCooldownMax: clampNum(p.dodgeCooldownMax, 0.35, 5, 1.4),
      abilityCooldownMax: clampNum(p.abilityCooldownMax, 1.5, 20, 7.5),
    },
    roomClearedIds: safeNumberArray(r.roomClearedIds),
    roomVisitedIds: safeNumberArray(r.roomVisitedIds),
    openedChestRoomIds: safeNumberArray(r.openedChestRoomIds),
    savedAt: safeInt(r.savedAt, Date.now()),
  };
}

/**
 * Safely merges raw parsed JSON (v1 or v2) with defaults so missing/corrupted
 * optional fields never wipe valid player progress.
 */
export function sanitizeSaveData(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  base.shards = safeInt(obj.shards, 0);
  base.lastSeed =
    typeof obj.lastSeed === 'number' && Number.isFinite(obj.lastSeed) ? Math.floor(obj.lastSeed) : null;
  base.tutorialCompleted = Boolean(obj.tutorialCompleted);
  base.tutorialRewardClaimed = Boolean(obj.tutorialRewardClaimed);

  if (obj.settings && typeof obj.settings === 'object') {
    const s = obj.settings as Record<string, unknown>;
    base.settings = {
      controlScheme: s.controlScheme === 'manual' ? 'manual' : 'easy',
      musicVolume: clampNum(s.musicVolume, 0, 1, base.settings.musicVolume),
      sfxVolume: clampNum(s.sfxVolume, 0, 1, base.settings.sfxVolume),
      muted: typeof s.muted === 'boolean' ? s.muted : base.settings.muted,
      showTutorial: typeof s.showTutorial === 'boolean' ? s.showTutorial : base.settings.showTutorial,
      screenShake: typeof s.screenShake === 'boolean' ? s.screenShake : base.settings.screenShake,
    };
  }

  if (obj.permanentUpgrades && typeof obj.permanentUpgrades === 'object') {
    const pu = obj.permanentUpgrades as Record<string, unknown>;
    for (const key of Object.keys(base.permanentUpgrades) as Array<PermanentUpgradeDef['id']>) {
      base.permanentUpgrades[key] = clampNum(Math.floor(Number(pu[key] ?? 0)), 0, 5, 0);
    }
  }

  base.discoveredRelics = safeStringArray(obj.discoveredRelics);

  if (obj.stats && typeof obj.stats === 'object') {
    const st = obj.stats as Record<string, unknown>;
    base.stats = {
      enemiesDefeated: safeInt(st.enemiesDefeated),
      elitesDefeated: safeInt(st.elitesDefeated),
      bossesDefeated: safeInt(st.bossesDefeated),
      runsStarted: safeInt(st.runsStarted),
      runsCompleted: safeInt(st.runsCompleted),
      runsWon: safeInt(st.runsWon),
      coinsEarned: safeInt(st.coinsEarned),
      coinsSpent: safeInt(st.coinsSpent),
      shardsEarned: safeInt(st.shardsEarned),
      shardsSpent: safeInt(st.shardsSpent),
      attacksDodged: safeInt(st.attacksDodged),
      untouchedElites: safeInt(st.untouchedElites),
      lowHpVictory: safeInt(st.lowHpVictory),
      bestRunLevel: Math.max(1, safeInt(st.bestRunLevel, 1)),
      bestRunRooms: safeInt(st.bestRunRooms),
      bestRunKills: safeInt(st.bestRunKills),
      maxUpgradesInRun: safeInt(st.maxUpgradesInRun),
      fastestBossSeconds:
        typeof st.fastestBossSeconds === 'number' && Number.isFinite(st.fastestBossSeconds) && st.fastestBossSeconds > 0
          ? st.fastestBossSeconds
          : null,
      bestScore: safeInt(st.bestScore),
      highestRoomReached: Math.max(safeInt(st.highestRoomReached), safeInt(st.bestRunRooms)),
      totalPlaytimeSeconds: safeInt(st.totalPlaytimeSeconds),
      challengesCompleted: safeInt(st.challengesCompleted),
    };
  }

  if (obj.achievements && typeof obj.achievements === 'object') {
    const ac = obj.achievements as Record<string, unknown>;
    for (const def of ACHIEVEMENTS) {
      const entry = ac[def.id];
      if (entry && typeof entry === 'object') {
        const e = entry as Record<string, unknown>;
        base.achievements[def.id] = {
          unlocked: Boolean(e.unlocked),
          unlockedAt: typeof e.unlockedAt === 'number' ? e.unlockedAt : undefined,
          rewardClaimed: Boolean(e.rewardClaimed),
          progress: safeInt(e.progress),
        };
      }
    }
  }

  if (obj.profile && typeof obj.profile === 'object') {
    const pr = obj.profile as Record<string, unknown>;
    const unlockedTitles = Array.from(
      new Set(['rift_hunter', ...safeStringArray(pr.unlockedTitleIds).filter((id) => VALID_TITLE_IDS.has(id))])
    );
    const unlockedPortraits = Array.from(
      new Set<ProfilePortraitId>([
        'hunter',
        ...safeStringArray(pr.unlockedPortraitIds).filter((id): id is ProfilePortraitId =>
          VALID_PORTRAIT_IDS.has(id as ProfilePortraitId)
        ),
      ])
    );
    const selectedTitleId =
      typeof pr.selectedTitleId === 'string' && unlockedTitles.includes(pr.selectedTitleId)
        ? pr.selectedTitleId
        : 'rift_hunter';
    const selectedPortraitId =
      typeof pr.selectedPortraitId === 'string' &&
      unlockedPortraits.includes(pr.selectedPortraitId as ProfilePortraitId)
        ? (pr.selectedPortraitId as ProfilePortraitId)
        : 'hunter';

    base.profile = {
      selectedTitleId,
      selectedPortraitId,
      unlockedTitleIds: unlockedTitles,
      unlockedPortraitIds: unlockedPortraits,
    };
  }

  if (obj.story && typeof obj.story === 'object') {
    const st = obj.story as Record<string, unknown>;
    const ch = st.currentChapter === 2 || st.currentChapter === 3 ? st.currentChapter : 1;
    base.story = {
      openingSeen: Boolean(st.openingSeen),
      currentChapter: ch as StoryChapterId,
      completedMilestones: safeStringArray(st.completedMilestones),
      discoveredLore: safeStringArray(st.discoveredLore),
      encounteredGuardians: safeStringArray(st.encounteredGuardians),
      claimedRewards: safeStringArray(st.claimedRewards),
    };
  }

  // Backward compat: veteran v1 players who already started runs skip forced opening/tutorial
  if ((obj.version === 1 || obj.version === undefined) && base.stats.runsStarted > 0) {
    if (obj.tutorialCompleted === undefined) base.tutorialCompleted = true;
    if (!obj.story) base.story.openingSeen = true;
  }

  // Sync earned unlocks for migrated saves
  if (base.stats.bossesDefeated > 0) {
    if (!base.profile.unlockedTitleIds.includes('gate_breaker')) base.profile.unlockedTitleIds.push('gate_breaker');
    if (!base.profile.unlockedPortraitIds.includes('warden')) base.profile.unlockedPortraitIds.push('warden');
  }
  if (base.stats.bestScore >= 7500 && !base.profile.unlockedTitleIds.includes('rift_legend')) {
    base.profile.unlockedTitleIds.push('rift_legend');
  }

  base.activeRun = sanitizeActiveRun(obj.activeRun);

  return base;
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw);
    return sanitizeSaveData(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    const payload: SaveData = { ...save, version: SAVE_VERSION };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully in restricted sandboxes
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  persistSave(fresh);
  return fresh;
}

/**
 * Idempotently grants a one-time story reward (shards, title, portrait, lore).
 */
export function applyStoryRewardOnce(
  save: SaveData,
  rewardId: string
): { updated: SaveData; granted: StoryRewardDef | null } {
  const def = STORY_REWARDS[rewardId];
  if (!def || save.story.claimedRewards.includes(rewardId)) {
    return { updated: save, granted: null };
  }

  const unlockedTitleIds = [...save.profile.unlockedTitleIds];
  if (def.titleId && !unlockedTitleIds.includes(def.titleId)) {
    unlockedTitleIds.push(def.titleId);
  }

  const unlockedPortraitIds = [...save.profile.unlockedPortraitIds];
  if (def.portraitId && !unlockedPortraitIds.includes(def.portraitId)) {
    unlockedPortraitIds.push(def.portraitId);
  }

  const discoveredLore = [...save.story.discoveredLore];
  if (def.loreId && !discoveredLore.includes(def.loreId)) {
    discoveredLore.push(def.loreId);
  }

  const updated: SaveData = {
    ...save,
    shards: save.shards + def.shards,
    stats: {
      ...save.stats,
      shardsEarned: save.stats.shardsEarned + def.shards,
    },
    profile: {
      ...save.profile,
      unlockedTitleIds,
      unlockedPortraitIds,
    },
    story: {
      ...save.story,
      claimedRewards: [...save.story.claimedRewards, rewardId],
      discoveredLore,
    },
  };

  return { updated, granted: def };
}

/**
 * Evaluates all achievements against current save metrics and unlocks linked titles.
 * Grants reward shards ONCE per achievement (duplicate-safe).
 */
export function evaluateAchievements(save: SaveData): {
  updated: SaveData;
  newlyUnlocked: AchievementDef[];
} {
  const next: SaveData = {
    ...save,
    achievements: { ...save.achievements },
    stats: { ...save.stats },
    profile: {
      ...save.profile,
      unlockedTitleIds: [...save.profile.unlockedTitleIds],
      unlockedPortraitIds: [...save.profile.unlockedPortraitIds],
    },
  };
  const newlyUnlocked: AchievementDef[] = [];

  for (const def of ACHIEVEMENTS) {
    const existing: AchievementProgress = next.achievements[def.id]
      ? { ...next.achievements[def.id] }
      : { unlocked: false, rewardClaimed: false, progress: 0 };

    const value = getAchievementMetricValue(next, def.metric);
    existing.progress = Math.max(existing.progress, Math.min(def.target, value));

    if (!existing.unlocked && value >= def.target) {
      existing.unlocked = true;
      existing.unlockedAt = Date.now();
      if (!existing.rewardClaimed) {
        existing.rewardClaimed = true;
        next.shards += def.rewardShards;
        next.stats.shardsEarned += def.rewardShards;
      }
      // Award profile titles linked to achievements
      if (def.id === 'shadow_dancer' && !next.profile.unlockedTitleIds.includes('shadow_dancer')) {
        next.profile.unlockedTitleIds.push('shadow_dancer');
      }
      if (def.id === 'score_tactician' && !next.profile.unlockedTitleIds.includes('rift_legend')) {
        next.profile.unlockedTitleIds.push('rift_legend');
      }
      newlyUnlocked.push(def);
    }
    next.achievements[def.id] = existing;
  }

  return { updated: next, newlyUnlocked };
}
