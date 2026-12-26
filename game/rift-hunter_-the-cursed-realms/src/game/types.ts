export type ScreenState =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_UP'
  | 'RELIC_SELECT'
  | 'DEFEAT'
  | 'BOSS_VICTORY'
  | 'SETTINGS'
  | 'PROFILE'
  | 'CHARACTER'
  | 'UPGRADES'
  | 'ACHIEVEMENTS'
  | 'STORY'
  | 'STORY_SCENE';

export type ControlScheme = 'easy' | 'manual';

export type Rarity = 'common' | 'rare' | 'epic' | 'cursed';

export type RoomType = 'start' | 'combat' | 'treasure' | 'elite' | 'boss';

export type Direction = 'north' | 'south' | 'east' | 'west';

export type RoomModifierId = 'none' | 'hasted_foes' | 'rich_vein' | 'blood_mist' | 'volatile_rift';

export type ProfilePortraitId = 'hunter' | 'guardian' | 'guide' | 'warden' | 'heart';

export type TutorialStepId =
  | 'welcome'
  | 'move'
  | 'combat'
  | 'dodge'
  | 'xp'
  | 'upgrade'
  | 'portal'
  | 'complete';

export type StoryChapterId = 1 | 2 | 3;

export type StorySpeakerId = 'hunter' | 'lira' | 'bren' | 'malakor' | 'narrator' | 'heart';

export interface RoomModifier {
  id: RoomModifierId;
  name: string;
  description: string;
  accent: string;
}

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'pillar' | 'altar' | 'ruin';
}

export interface Hazard {
  x: number;
  y: number;
  r: number;
  kind: 'spikes' | 'rift_vent';
  cycle: number;
  phaseOffset: number;
  active: boolean;
  damage: number;
}

export interface LootPickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'xp' | 'coin' | 'heal' | 'shard' | 'chest';
  value: number;
  bobOffset: number;
  collected?: boolean;
}

export interface EnemySpawnPlan {
  kind: 'skeleton' | 'cultist' | 'hound' | 'boss';
  x: number;
  y: number;
  isElite: boolean;
}

export interface RoomNode {
  id: number;
  gx: number;
  gy: number;
  type: RoomType;
  depth: number;
  name: string;
  modifier: RoomModifierId;
  connections: Partial<Record<Direction, number>>;
  obstacles: Obstacle[];
  hazards: Hazard[];
  spawns: EnemySpawnPlan[];
  chests: Array<{ x: number; y: number; opened: boolean }>;
  visited: boolean;
  cleared: boolean;
  relicDropped: boolean;
}

export interface DungeonMap {
  seed: number;
  rooms: RoomNode[];
  startRoomId: number;
  bossRoomId: number;
  width: number;
  height: number;
}

export interface UpgradeDef {
  id: string;
  name: string;
  rarity: Rarity;
  description: string;
  statLabel: string;
  maxStacks: number;
  icon: 'sword' | 'zap' | 'heart' | 'wind' | 'target' | 'dodge' | 'blood' | 'pierce' | 'magnet' | 'clock' | 'shield' | 'crown' | 'hammer' | 'leaf';
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: Rarity;
  effectText: string;
  tradeoffText: string;
  stackable: boolean;
  stackNote: string;
  accent: string;
  icon: 'blood_echo' | 'storm_chain' | 'voidstep' | 'soul_forge' | 'greed_sigil' | 'cinder_heart';
}

export interface PermanentUpgradeDef {
  id: 'vitality' | 'might' | 'alacrity' | 'precision' | 'aegis' | 'fortune';
  name: string;
  description: string;
  perLevelLabel: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  conditionLabel: string;
  target: number;
  rewardShards: number;
  metric:
    | 'lifetimeKills'
    | 'runsStarted'
    | 'uniqueRelics'
    | 'untouchedElites'
    | 'bossesDefeated'
    | 'lowHpVictory'
    | 'lifetimeCoinsEarned'
    | 'bestRunLevel'
    | 'lifetimeAttacksDodged'
    | 'maxUpgradesInRun'
    | 'runsCompleted'
    | 'bestScore'
    | 'highestRoomReached'
    | 'storyMilestones'
    | 'loreDiscovered';
}

export interface AchievementProgress {
  unlocked: boolean;
  unlockedAt?: number;
  rewardClaimed: boolean;
  progress: number;
}

export interface ProfileTitleDef {
  id: string;
  label: string;
  unlockHint: string;
  accent: string;
}

export interface ProfilePortraitDef {
  id: ProfilePortraitId;
  label: string;
  src: string;
  unlockHint: string;
  accent: string;
}

export interface PlayerProfileData {
  selectedTitleId: string;
  selectedPortraitId: ProfilePortraitId;
  unlockedTitleIds: string[];
  unlockedPortraitIds: ProfilePortraitId[];
}

export interface StoryLine {
  speaker: StorySpeakerId;
  speakerName: string;
  speakerRole: string;
  text: string;
}

export interface StorySceneDef {
  id: string;
  title: string;
  chapter: StoryChapterId;
  subtitle: string;
  accent: string;
  lines: StoryLine[];
  rewardId?: string;
  loreIds?: string[];
}

export interface StoryChapterDef {
  id: StoryChapterId;
  numeral: string;
  title: string;
  description: string;
  summary: string;
  accent: string;
}

export interface LoreEntryDef {
  id: string;
  chapter: StoryChapterId;
  title: string;
  lockedHint: string;
  body: string;
  sourceLabel: string;
}

export interface NamedGuardianDef {
  id: string;
  name: string;
  title: string;
  portraitKey: 'guardian' | 'warden';
  description: string;
  introLine: string;
  loreHint: string;
  accent: string;
}

export interface StoryMilestoneDef {
  id: string;
  chapter: StoryChapterId;
  title: string;
  conditionHint: string;
  sceneId: string;
  rewardId?: string;
}

export interface StoryRewardDef {
  id: string;
  label: string;
  shards: number;
  titleId?: string;
  portraitId?: ProfilePortraitId;
  loreId?: string;
}

export interface StoryProgressData {
  openingSeen: boolean;
  currentChapter: StoryChapterId;
  completedMilestones: string[];
  discoveredLore: string[];
  encounteredGuardians: string[];
  claimedRewards: string[];
}

export interface GameSettings {
  controlScheme: ControlScheme;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  showTutorial: boolean;
  screenShake: boolean;
}

export interface LifetimeStats {
  enemiesDefeated: number;
  elitesDefeated: number;
  bossesDefeated: number;
  runsStarted: number;
  runsCompleted: number;
  runsWon: number;
  coinsEarned: number;
  coinsSpent: number;
  shardsEarned: number;
  shardsSpent: number;
  attacksDodged: number;
  untouchedElites: number;
  lowHpVictory: number;
  bestRunLevel: number;
  bestRunRooms: number;
  bestRunKills: number;
  maxUpgradesInRun: number;
  fastestBossSeconds: number | null;
  bestScore: number;
  highestRoomReached: number;
  totalPlaytimeSeconds: number;
  challengesCompleted: number;
}

export interface SavedActiveRunSnapshot {
  seed: number;
  floorNumber: number;
  currentRoomId: number;
  totalRoomsCleared: number;
  score: number;
  comboPeak: number;
  kills: number;
  elitesDefeated: number;
  bossesDefeatedInRun: number;
  dodgedAttacks: number;
  elapsedSeconds: number;
  upgradesCount: number;
  activeUpgrades: Record<string, number>;
  activeRelics: string[];
  lowHpReached: boolean;
  player: {
    hp: number;
    maxHp: number;
    xp: number;
    xpToNext: number;
    level: number;
    coins: number;
    damage: number;
    attackSpeed: number;
    critChance: number;
    critMultiplier: number;
    moveSpeed: number;
    defense: number;
    pickupRange: number;
    lifeSteal: number;
    penetration: number;
    eliteBonus: number;
    regenPerSec: number;
    dodgeCooldownMax: number;
    abilityCooldownMax: number;
  };
  roomClearedIds: number[];
  roomVisitedIds: number[];
  openedChestRoomIds: number[];
  savedAt: number;
}

export interface SaveData {
  version: number;
  shards: number;
  settings: GameSettings;
  permanentUpgrades: Record<PermanentUpgradeDef['id'], number>;
  achievements: Record<string, AchievementProgress>;
  discoveredRelics: string[];
  stats: LifetimeStats;
  lastSeed: number | null;
  tutorialCompleted: boolean;
  tutorialRewardClaimed: boolean;
  profile: PlayerProfileData;
  story: StoryProgressData;
  activeRun: SavedActiveRunSnapshot | null;
}

export interface ToastNotification {
  id: number;
  title: string;
  subtitle: string;
  tone: 'gold' | 'violet' | 'crimson' | 'frost';
}

export interface RunStatsSnapshot {
  seed: number;
  floorNumber: number;
  roomsCleared: number;
  totalRooms: number;
  totalRoomsClearedAllFloors: number;
  kills: number;
  elitesDefeated: number;
  bossesDefeatedInRun: number;
  level: number;
  coins: number;
  shardsEarned: number;
  elapsedSeconds: number;
  upgradesCount: number;
  relics: string[];
  lowHpReached: boolean;
  dodgedAttacks: number;
  bossDefeated: boolean;
  newAchievements: AchievementDef[];
  score: number;
  previousBestScore: number;
  isNewBestScore: boolean;
  comboPeak: number;
  storyFragmentsFound: string[];
}

export interface PlayerHudStats {
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  coins: number;
  damage: number;
  attackSpeed: number;
  critChance: number;
  critMultiplier: number;
  moveSpeed: number;
  defense: number;
  pickupRange: number;
  lifeSteal: number;
  penetration: number;
  eliteBonus: number;
  dodgeCooldown: number;
  dodgeCooldownMax: number;
  abilityCooldown: number;
  abilityCooldownMax: number;
  abilityReady: boolean;
  dodgeReady: boolean;
}

export interface BossHudInfo {
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
}

export interface MinimapRoom {
  id: number;
  gx: number;
  gy: number;
  type: RoomType;
  visited: boolean;
  cleared: boolean;
  current: boolean;
  connections: Partial<Record<Direction, number>>;
}

export interface TutorialSnapshot {
  step: TutorialStepId;
  stepIndex: number;
  totalSteps: number;
  title: string;
  instruction: string;
  subHint: string;
  isReplay: boolean;
  scheme: ControlScheme;
  modalOpen: boolean;
}

export interface HudSnapshot {
  player: PlayerHudStats;
  roomName: string;
  roomType: RoomType;
  roomModifier: RoomModifier;
  roomCleared: boolean;
  enemiesRemaining: number;
  seed: number;
  floorNumber: number;
  roomsCleared: number;
  totalRooms: number;
  totalRoomsClearedAllFloors: number;
  runKills: number;
  elapsedSeconds: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimerRatio: number;
  activeRelics: string[];
  activeUpgrades: Record<string, number>;
  boss: BossHudInfo | null;
  eliteActive: boolean;
  activeGuardianName: string | null;
  tutorialHint: string | null;
  isTutorial: boolean;
  tutorial: TutorialSnapshot | null;
  minimap: MinimapRoom[];
  portalPrompt: string | null;
}

export interface EffectiveBaseStats {
  maxHp: number;
  damage: number;
  attackSpeed: number;
  critChance: number;
  moveSpeed: number;
  defense: number;
  goldMultiplier: number;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  attackHeld: boolean;
  aimX: number;
  aimY: number;
  hasAim: boolean;
}

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const WALL_THICKNESS = 56;
export const DOOR_WIDTH = 136;
export const SAVE_VERSION = 2;

export const ASSET_PATHS = {
  titleKeyArt: '/src/assets/images/cartoon_title_art_1798202202055.jpg',
  hunterPortrait: '/src/assets/images/cartoon_hunter_portrait_1798202203911.jpg',
  bossPortrait: '/src/assets/images/cartoon_boss_portrait_1798202204893.jpg',
  guidePortrait: '/src/assets/images/cartoon_guide_portrait_1798279152976.jpg',
  guardianPortrait: '/src/assets/images/cartoon_guardian_portrait_1798279154871.jpg',
  heartCrest: '/src/assets/images/cartoon_heart_crest_1798279153624.jpg',
};
