import {
  ASSET_PATHS,
  AchievementDef,
  EffectiveBaseStats,
  PermanentUpgradeDef,
  ProfilePortraitDef,
  ProfilePortraitId,
  ProfileTitleDef,
  RelicDef,
  RoomModifier,
  RoomModifierId,
  SaveData,
  UpgradeDef,
} from './types';
import { SeededRNG } from './rng';

/**
 * Single configurable source of truth for run scoring values.
 */
export const SCORE_CONFIG = {
  ordinaryEnemy: 100,
  eliteEnemy: 500,
  roomClear: 250,
  bossDefeat: 2000,
  skillfulDodge: 50,
  coinPickup: 5,
  chestOpened: 150,
  challengeEncounter: 400,
  depthMilestone: 150,
  comboWindowSeconds: 4.0,
  comboStep: 0.1,
  maxComboMultiplier: 2.0,
} as const;

export const PROFILE_TITLES: ProfileTitleDef[] = [
  {
    id: 'rift_hunter',
    label: 'Rift Hunter',
    unlockHint: 'Default title',
    accent: '#38bdf8',
  },
  {
    id: 'lantern_friend',
    label: 'Lantern’s Ally',
    unlockHint: 'Meet Lira in Chapter II',
    accent: '#2dd4bf',
  },
  {
    id: 'gate_breaker',
    label: 'Gate Breaker',
    unlockHint: 'Defeat Malakor in Chapter I',
    accent: '#fbbf24',
  },
  {
    id: 'shadow_dancer',
    label: 'Shadow Dancer',
    unlockHint: 'Unlock Shadow Dancer achievement',
    accent: '#c084fc',
  },
  {
    id: 'echo_keeper',
    label: 'Echo Keeper',
    unlockHint: 'Reach Chapter III milestone',
    accent: '#a855f7',
  },
  {
    id: 'rift_legend',
    label: 'Rift Legend',
    unlockHint: 'Score 7,500+ in a single run',
    accent: '#fde047',
  },
];

export const PROFILE_PORTRAITS: ProfilePortraitDef[] = [
  {
    id: 'hunter',
    label: 'Rift Hunter',
    src: ASSET_PATHS.hunterPortrait,
    unlockHint: 'Available from the start',
    accent: '#38bdf8',
  },
  {
    id: 'guardian',
    label: 'Bramble-Oath Bren',
    src: ASSET_PATHS.guardianPortrait,
    unlockHint: 'Encounter an Elite guardian',
    accent: '#4ade80',
  },
  {
    id: 'guide',
    label: 'Lira, Lantern-Keeper',
    src: ASSET_PATHS.guidePortrait,
    unlockHint: 'Meet Lira in Chapter II',
    accent: '#2dd4bf',
  },
  {
    id: 'warden',
    label: 'Malakor',
    src: ASSET_PATHS.bossPortrait,
    unlockHint: 'Defeat Malakor, the Rift Warden',
    accent: '#c084fc',
  },
  {
    id: 'heart',
    label: 'Heart of the Rift',
    src: ASSET_PATHS.heartCrest,
    unlockHint: 'Unlock Chapter III story clue',
    accent: '#fbbf24',
  },
];

export function getPortraitSrc(id: ProfilePortraitId): string {
  return PROFILE_PORTRAITS.find((p) => p.id === id)?.src ?? ASSET_PATHS.hunterPortrait;
}

export function getTitleLabel(id: string): string {
  return PROFILE_TITLES.find((t) => t.id === id)?.label ?? 'Rift Hunter';
}

export interface PlayerRankInfo {
  rank: number;
  label: string;
  currentXp: number;
  xpIntoRank: number;
  xpForNextRank: number;
  progressRatio: number;
}

const RANK_LABELS = [
  'Gate Initiate',
  'Rift Scout',
  'Shard Seeker',
  'Ruins Stalker',
  'Echo Runner',
  'Lantern Bearer',
  'Warden Challenger',
  'Astral Champion',
  'Heart Sovereign',
];

export function computePlayerRank(save: SaveData): PlayerRankInfo {
  const s = save.stats;
  const totalXp =
    s.enemiesDefeated * 6 +
    s.elitesDefeated * 35 +
    s.bossesDefeated * 180 +
    s.runsCompleted * 40 +
    Math.floor(s.bestScore / 45) +
    save.story.completedMilestones.length * 80 +
    save.story.discoveredLore.length * 50 +
    Object.values(save.achievements).filter((a) => a.unlocked).length * 45;

  let rank = 1;
  let threshold = 180;
  let remaining = totalXp;
  while (remaining >= threshold && rank < 50) {
    remaining -= threshold;
    rank++;
    threshold = Math.round(180 + (rank - 1) * 95);
  }
  const label = RANK_LABELS[Math.min(RANK_LABELS.length - 1, Math.floor((rank - 1) / 2))];
  return {
    rank,
    label,
    currentXp: totalXp,
    xpIntoRank: remaining,
    xpForNextRank: threshold,
    progressRatio: Math.min(1, remaining / Math.max(1, threshold)),
  };
}

export const ROOM_MODIFIERS: Record<RoomModifierId, RoomModifier> = {
  none: {
    id: 'none',
    name: 'Clear Sky',
    description: 'Standard realm conditions.',
    accent: '#c7d6ee',
  },
  hasted_foes: {
    id: 'hasted_foes',
    name: 'Breezy Frenzy',
    description: 'Foes move 16% faster (+15% XP).',
    accent: '#38bdf8',
  },
  rich_vein: {
    id: 'rich_vein',
    name: 'Golden Bloom',
    description: '+40% coin drops in this chamber.',
    accent: '#fbbf24',
  },
  blood_mist: {
    id: 'blood_mist',
    name: 'Ember Haze',
    description: 'All damage dealt & taken +18%.',
    accent: '#ff5c72',
  },
  volatile_rift: {
    id: 'volatile_rift',
    name: 'Sparkling Rift',
    description: 'Active crystal vents erupt across the floor.',
    accent: '#c084fc',
  },
};

export const UPGRADE_POOL: UpgradeDef[] = [
  {
    id: 'dmg_edge',
    name: 'Tempered Edge',
    rarity: 'common',
    description: 'Hones your rift blade for heavier strikes.',
    statLabel: '+20% Attack Damage',
    maxStacks: 6,
    icon: 'sword',
  },
  {
    id: 'atk_swift',
    name: 'Swift Strikes',
    rarity: 'common',
    description: 'Fluid follow-through shortens recovery between swings.',
    statLabel: '+16% Attack Speed',
    maxStacks: 5,
    icon: 'zap',
  },
  {
    id: 'max_hp',
    name: 'Iron Vitality',
    rarity: 'common',
    description: 'Fortifies your vessel and restores the gained health.',
    statLabel: '+30 Max HP & Heal',
    maxStacks: 6,
    icon: 'heart',
  },
  {
    id: 'move_spd',
    name: 'Windrunner',
    rarity: 'common',
    description: 'Lightens your stride across cursed flagstones.',
    statLabel: '+12% Move Speed',
    maxStacks: 4,
    icon: 'wind',
  },
  {
    id: 'crit_chance',
    name: 'Keen Sight',
    rarity: 'rare',
    description: 'Exposes weak seams in spectral armor.',
    statLabel: '+10% Crit Chance',
    maxStacks: 5,
    icon: 'target',
  },
  {
    id: 'dodge_cd',
    name: 'Shadow Step',
    rarity: 'rare',
    description: 'Deepens your phase roll and recovers faster.',
    statLabel: '-18% Dodge Cooldown',
    maxStacks: 3,
    icon: 'dodge',
  },
  {
    id: 'life_steal',
    name: 'Sanguine Blade',
    rarity: 'epic',
    description: 'Each blow siphons a fragment of enemy vitality.',
    statLabel: '+5% Life Steal',
    maxStacks: 3,
    icon: 'blood',
  },
  {
    id: 'pierce',
    name: 'Piercing Rift',
    rarity: 'rare',
    description: 'Slash waves and bolts pierce through additional foes.',
    statLabel: '+1 Hit Penetration',
    maxStacks: 3,
    icon: 'pierce',
  },
  {
    id: 'xp_magnet',
    name: 'Astral Magnet',
    rarity: 'common',
    description: 'Pulls nearby XP shards and gold coins from further away.',
    statLabel: '+48% Pickup Range',
    maxStacks: 4,
    icon: 'magnet',
  },
  {
    id: 'ability_cd',
    name: 'Arcane Focus',
    rarity: 'rare',
    description: 'Shortens cooldown of your Rift Nova special ability.',
    statLabel: '-18% Ability Cooldown',
    maxStacks: 3,
    icon: 'clock',
  },
  {
    id: 'armor',
    name: 'Obsidian Plate',
    rarity: 'common',
    description: 'Reduces damage taken from melee, bolts, and traps.',
    statLabel: '+6 Defense',
    maxStacks: 5,
    icon: 'shield',
  },
  {
    id: 'elite_bane',
    name: "Warden's Bane",
    rarity: 'epic',
    description: 'Runes glow hotter near powerful champions and bosses.',
    statLabel: '+28% vs Elites & Boss',
    maxStacks: 3,
    icon: 'crown',
  },
  {
    id: 'crushing_crit',
    name: 'Crushing Force',
    rarity: 'rare',
    description: 'Amplifies critical impact multiplier and knockback.',
    statLabel: '+35% Crit Damage',
    maxStacks: 3,
    icon: 'hammer',
  },
  {
    id: 'vital_mend',
    name: 'Rejuvenating Ward',
    rarity: 'common',
    description: 'Immediately restores 40% HP and adds slow regeneration.',
    statLabel: 'Heal 40% + 1.5 HP/s',
    maxStacks: 4,
    icon: 'leaf',
  },
];

export const RELIC_POOL: RelicDef[] = [
  {
    id: 'blood_echo',
    name: 'Blood Echo',
    rarity: 'rare',
    effectText: '+55% damage while below 50% HP.',
    tradeoffText: '-10% maximum health.',
    stackable: false,
    stackNote: 'Unique relic',
    accent: '#ff5c72',
    icon: 'blood_echo',
  },
  {
    id: 'storm_chain',
    name: 'Storm Chain',
    rarity: 'epic',
    effectText: 'Critical hits arc lightning to 3 nearby foes (60% dmg).',
    tradeoffText: '-6% attack speed.',
    stackable: false,
    stackNote: 'Unique relic',
    accent: '#38bdf8',
    icon: 'storm_chain',
  },
  {
    id: 'voidstep',
    name: 'Voidstep',
    rarity: 'rare',
    effectText: 'Dodging spawns damaging shadow rifts along your trail.',
    tradeoffText: '+12% dodge cooldown.',
    stackable: false,
    stackNote: 'Unique relic',
    accent: '#c084fc',
    icon: 'voidstep',
  },
  {
    id: 'soul_forge',
    name: 'Soul Forge',
    rarity: 'common',
    effectText: 'Defeating foes has a 28% chance to restore 10% Max HP.',
    tradeoffText: '-6% movement speed.',
    stackable: false,
    stackNote: 'Unique relic',
    accent: '#34d399',
    icon: 'soul_forge',
  },
  {
    id: 'greed_sigil',
    name: 'Greed Sigil',
    rarity: 'cursed',
    effectText: '+65% coins & Rift Shards from all sources.',
    tradeoffText: 'Enemies gain +22% HP and +15% damage.',
    stackable: false,
    stackNote: 'Unique curse',
    accent: '#fbbf24',
    icon: 'greed_sigil',
  },
  {
    id: 'cinder_heart',
    name: 'Cinder Heart',
    rarity: 'epic',
    effectText: 'Rift Nova radius +35% and leaves burning damage.',
    tradeoffText: '-4 defense.',
    stackable: false,
    stackNote: 'Unique relic',
    accent: '#fb923c',
    icon: 'cinder_heart',
  },
];

export const PERMANENT_UPGRADES: PermanentUpgradeDef[] = [
  {
    id: 'vitality',
    name: 'Vessel Vitality',
    description: 'Permanently increases starting maximum health.',
    perLevelLabel: '+15 Max HP',
    maxLevel: 5,
    baseCost: 20,
    costStep: 18,
  },
  {
    id: 'might',
    name: 'Riftborn Might',
    description: 'Permanently increases base attack damage.',
    perLevelLabel: '+3 Damage',
    maxLevel: 5,
    baseCost: 22,
    costStep: 20,
  },
  {
    id: 'alacrity',
    name: 'Hunter Alacrity',
    description: 'Faster blade swings and swifter footwork.',
    perLevelLabel: '+5% Atk & +2.5% Move',
    maxLevel: 5,
    baseCost: 25,
    costStep: 22,
  },
  {
    id: 'precision',
    name: 'Pale Precision',
    description: 'Higher base critical strike chance each run.',
    perLevelLabel: '+3% Crit Chance',
    maxLevel: 5,
    baseCost: 24,
    costStep: 22,
  },
  {
    id: 'aegis',
    name: 'Runed Aegis',
    description: 'Hardens your armor against dungeon hazards.',
    perLevelLabel: '+2.5 Defense',
    maxLevel: 5,
    baseCost: 22,
    costStep: 18,
  },
  {
    id: 'fortune',
    name: 'Gilded Fortune',
    description: 'Boosts coins and Rift Shards recovered each run.',
    perLevelLabel: '+12% Coin & Shard',
    maxLevel: 5,
    baseCost: 26,
    costStep: 24,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    name: 'First Blood',
    description: 'Slay your first creature inside the shattered Rift.',
    conditionLabel: 'Defeat 1 enemy',
    target: 1,
    rewardShards: 15,
    metric: 'lifetimeKills',
  },
  {
    id: 'dungeon_delver',
    name: 'Dungeon Delver',
    description: 'Brave the rift across repeated descents.',
    conditionLabel: 'Start 5 runs',
    target: 5,
    rewardShards: 25,
    metric: 'runsStarted',
  },
  {
    id: 'relic_collector',
    name: 'Relic Collector',
    description: 'Discover five distinct cursed relics from elites.',
    conditionLabel: 'Collect 5 relic types',
    target: 5,
    rewardShards: 40,
    metric: 'uniqueRelics',
  },
  {
    id: 'untouched',
    name: 'Untouched',
    description: 'Vanquish an Elite champion without taking a single hit.',
    conditionLabel: 'Flawless elite kill',
    target: 1,
    rewardShards: 50,
    metric: 'untouchedElites',
  },
  {
    id: 'boss_slayer',
    name: 'Boss Slayer',
    description: 'Defeat Malakor, the Rift Warden.',
    conditionLabel: 'Slay 1 boss',
    target: 1,
    rewardShards: 60,
    metric: 'bossesDefeated',
  },
  {
    id: 'survivor',
    name: 'Survivor',
    description: 'Claim victory in a run after dropping below 25% health.',
    conditionLabel: 'Win after low HP',
    target: 1,
    rewardShards: 50,
    metric: 'lowHpVictory',
  },
  {
    id: 'treasure_hunter',
    name: 'Treasure Hunter',
    description: 'Amass gold from slain monsters and hidden chests.',
    conditionLabel: 'Collect 300 coins',
    target: 300,
    rewardShards: 30,
    metric: 'lifetimeCoinsEarned',
  },
  {
    id: 'level_climber',
    name: 'Level Climber',
    description: 'Push your hunter to level 6 in a single run.',
    conditionLabel: 'Reach Level 6',
    target: 6,
    rewardShards: 30,
    metric: 'bestRunLevel',
  },
  {
    id: 'shadow_dancer',
    name: 'Shadow Dancer',
    description: 'Phase cleanly through incoming strikes or bolts.',
    conditionLabel: 'Dodge 12 attacks',
    target: 12,
    rewardShards: 40,
    metric: 'lifetimeAttacksDodged',
  },
  {
    id: 'monster_hunter',
    name: 'Monster Hunter',
    description: 'Thin the hostile horde across all descents.',
    conditionLabel: 'Defeat 100 enemies',
    target: 100,
    rewardShards: 50,
    metric: 'lifetimeKills',
  },
  {
    id: 'build_master',
    name: 'Build Master',
    description: 'Draft six upgrades during a single run.',
    conditionLabel: 'Gain 6 upgrades in run',
    target: 6,
    rewardShards: 35,
    metric: 'maxUpgradesInRun',
  },
  {
    id: 'persistent_hunter',
    name: 'Persistent Hunter',
    description: 'See three runs through to their conclusion.',
    conditionLabel: 'Complete 3 runs',
    target: 3,
    rewardShards: 35,
    metric: 'runsCompleted',
  },
  {
    id: 'rift_conqueror',
    name: 'Rift Conqueror',
    description: 'Break the Warden’s cycle twice.',
    conditionLabel: 'Slay 2 bosses',
    target: 2,
    rewardShards: 75,
    metric: 'bossesDefeated',
  },
  // Score & Endless Depth Achievements
  {
    id: 'score_spark',
    name: 'Rising Spark',
    description: 'Earn 2,500 points in a single run.',
    conditionLabel: 'Score 2,500 pts',
    target: 2500,
    rewardShards: 30,
    metric: 'bestScore',
  },
  {
    id: 'score_tactician',
    name: 'Rift Tactician',
    description: 'Earn 7,500 points in a single run.',
    conditionLabel: 'Score 7,500 pts',
    target: 7500,
    rewardShards: 55,
    metric: 'bestScore',
  },
  {
    id: 'score_legend',
    name: 'Shattered Legend',
    description: 'Earn 15,000 points in a single run.',
    conditionLabel: 'Score 15,000 pts',
    target: 15000,
    rewardShards: 85,
    metric: 'bestScore',
  },
  {
    id: 'endless_wanderer',
    name: 'Endless Wanderer',
    description: 'Clear 8 chambers in a single descent.',
    conditionLabel: 'Clear 8 chambers',
    target: 8,
    rewardShards: 50,
    metric: 'highestRoomReached',
  },
  // Story Campaign Achievements
  {
    id: 'lore_seeker',
    name: 'Fragment Seeker',
    description: 'Discover three lore fragments hidden inside the Rift.',
    conditionLabel: 'Find 3 lore entries',
    target: 3,
    rewardShards: 35,
    metric: 'loreDiscovered',
  },
  {
    id: 'story_chronicler',
    name: 'Chronicler of Echoes',
    description: 'Complete five story milestones across the campaign.',
    conditionLabel: '5 story milestones',
    target: 5,
    rewardShards: 60,
    metric: 'storyMilestones',
  },
];

export function getPermanentUpgradeCost(def: PermanentUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export function computeEffectiveBaseStats(save: SaveData): EffectiveBaseStats {
  const pu = save.permanentUpgrades;
  return {
    maxHp: 120 + (pu.vitality || 0) * 15,
    damage: 24 + (pu.might || 0) * 3,
    attackSpeed: 1.85 * (1 + (pu.alacrity || 0) * 0.05),
    critChance: Math.min(0.65, 0.1 + (pu.precision || 0) * 0.03),
    moveSpeed: 268 * (1 + (pu.alacrity || 0) * 0.025),
    defense: 2 + (pu.aegis || 0) * 2.5,
    goldMultiplier: 1 + (pu.fortune || 0) * 0.12,
  };
}

export function getAchievementMetricValue(save: SaveData, metric: AchievementDef['metric']): number {
  switch (metric) {
    case 'lifetimeKills':
      return save.stats.enemiesDefeated;
    case 'runsStarted':
      return save.stats.runsStarted;
    case 'uniqueRelics':
      return save.discoveredRelics.length;
    case 'untouchedElites':
      return save.stats.untouchedElites;
    case 'bossesDefeated':
      return save.stats.bossesDefeated;
    case 'lowHpVictory':
      return save.stats.lowHpVictory;
    case 'lifetimeCoinsEarned':
      return save.stats.coinsEarned;
    case 'bestRunLevel':
      return save.stats.bestRunLevel;
    case 'lifetimeAttacksDodged':
      return save.stats.attacksDodged;
    case 'maxUpgradesInRun':
      return save.stats.maxUpgradesInRun;
    case 'runsCompleted':
      return save.stats.runsCompleted;
    case 'bestScore':
      return save.stats.bestScore;
    case 'highestRoomReached':
      return save.stats.highestRoomReached;
    case 'storyMilestones':
      return save.story.completedMilestones.length;
    case 'loreDiscovered':
      return save.story.discoveredLore.length;
    default:
      return 0;
  }
}

export function rollUpgradeChoices(
  rng: SeededRNG,
  currentStacks: Record<string, number>,
  count = 3
): UpgradeDef[] {
  const eligible = UPGRADE_POOL.filter((u) => (currentStacks[u.id] || 0) < u.maxStacks);
  const pool = eligible.length >= count ? eligible : UPGRADE_POOL;

  const picked: UpgradeDef[] = [];
  const used = new Set<string>();

  for (let i = 0; i < count && used.size < pool.length; i++) {
    const candidates = pool.filter((u) => !used.has(u.id));
    let totalWeight = 0;
    const weights = candidates.map((u) => {
      const w = u.rarity === 'epic' ? 1.0 : u.rarity === 'rare' ? 2.1 : 3.6;
      totalWeight += w;
      return w;
    });
    let r = rng.range(0, totalWeight);
    let chosen = candidates[candidates.length - 1];
    for (let j = 0; j < candidates.length; j++) {
      r -= weights[j];
      if (r <= 0) {
        chosen = candidates[j];
        break;
      }
    }
    used.add(chosen.id);
    picked.push(chosen);
  }
  return picked;
}

export function rollRelicChoices(rng: SeededRNG, ownedRelicIds: string[], count = 3): RelicDef[] {
  const ownedSet = new Set(ownedRelicIds);
  const unowned = RELIC_POOL.filter((r) => !ownedSet.has(r.id));
  const source = unowned.length >= count ? unowned : [...unowned, ...RELIC_POOL.filter((r) => ownedSet.has(r.id))];
  return rng.shuffle(source).slice(0, count);
}

export function getUpgradeById(id: string): UpgradeDef | undefined {
  return UPGRADE_POOL.find((u) => u.id === id);
}

export function getRelicById(id: string): RelicDef | undefined {
  return RELIC_POOL.find((r) => r.id === id);
}

export function getRarityColor(rarity: UpgradeDef['rarity']): string {
  switch (rarity) {
    case 'common':
      return '#6ee7b7';
    case 'rare':
      return '#38bdf8';
    case 'epic':
      return '#c084fc';
    case 'cursed':
      return '#ff5c72';
  }
}
