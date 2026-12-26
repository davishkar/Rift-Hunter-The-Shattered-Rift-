import { audio } from './audio';
import {
  ROOM_MODIFIERS,
  SCORE_CONFIG,
  computeEffectiveBaseStats,
  getRelicById,
  rollRelicChoices,
  rollUpgradeChoices,
} from './data';
import { generateDungeon } from './dungeon';
import { SeededRNG, generateRunSeed } from './rng';
import {
  AchievementDef,
  BossHudInfo,
  DOOR_WIDTH,
  Direction,
  DungeonMap,
  GameSettings,
  HudSnapshot,
  LootPickup,
  RelicDef,
  RoomNode,
  RunStatsSnapshot,
  SaveData,
  SavedActiveRunSnapshot,
  TouchInputState,
  TutorialSnapshot,
  TutorialStepId,
  UpgradeDef,
  WALL_THICKNESS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  radius: number;
  spread: number;
  life: number;
  maxLife: number;
  crit: boolean;
  isBoss?: boolean;
  color: string;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  life: number;
  penetrationLeft: number;
  hitIds: Set<number>;
  isCrit?: boolean;
}

interface Enemy {
  id: number;
  kind: 'skeleton' | 'cultist' | 'hound' | 'boss';
  isElite: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  facing: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'dash';
  stateTimer: number;
  cooldown: number;
  hitFlash: number;
  burnTimer: number;
  burnTick: number;
  attackAngle: number;
  targetX: number;
  targetY: number;
  bossPattern: number;
  bossPhase: 1 | 2;
  animTime: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

interface VoidZone {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damage: number;
  color: string;
}

interface TelegraphZone {
  kind: 'cone' | 'line' | 'ring';
  x: number;
  y: number;
  angle: number;
  radius: number;
  length: number;
  width: number;
  spread: number;
  progress: number;
  color: string;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelUp: (choices: UpgradeDef[]) => void;
  onRelicSelect: (choices: RelicDef[]) => void;
  onBossVictory: (summary: RunStatsSnapshot) => void;
  onDefeat: (summary: RunStatsSnapshot) => void;
  onEventProgress: (event: EngineEvent) => void;
  onPauseRequest: () => void;
  onStoryTrigger: (sceneId: string) => void;
  onTutorialFinish: (isReplay: boolean, skipped: boolean) => void;
  onRunCheckpoint: (snapshot: SavedActiveRunSnapshot) => void;
}

export type EngineEvent =
  | { type: 'run_started'; seed: number }
  | { type: 'enemy_killed'; isElite: boolean; untouchedElite: boolean; isBoss: boolean; score: number }
  | { type: 'coin_collected'; amount: number; score: number }
  | { type: 'attack_dodged'; score: number }
  | { type: 'level_reached'; level: number }
  | { type: 'upgrade_chosen'; totalUpgrades: number }
  | { type: 'relic_chosen'; relicId: string }
  | { type: 'room_cleared'; roomsCleared: number; totalRoomsCleared: number; kills: number; score: number; isChallenge: boolean }
  | { type: 'depth_reached'; depth: number; score: number }
  | { type: 'playtime_tick'; seconds: number }
  | { type: 'boss_entered' }
  | { type: 'elite_entered'; guardianId: string }
  | {
      type: 'run_finished';
      won: boolean;
      roomsCleared: number;
      totalRoomsCleared: number;
      kills: number;
      level: number;
      elapsed: number;
      upgradesCount: number;
      lowHpVictory: boolean;
      shardsAwarded: number;
      score: number;
    };

const PARTICLE_POOL_SIZE = 220;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private saveProvider: () => SaveData;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private paused = true;
  private runActive = false;

  // Responsive canvas scaling transform
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private dpr = 1;

  // Core simulation state
  private rng = new SeededRNG(104729);
  private dungeon!: DungeonMap;
  private currentRoom!: RoomNode;
  private nextEntityId = 1;
  private elapsedSeconds = 0;
  private roomTime = 0;
  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private doorCooldown = 0;
  private transitionFlash = 0;
  private bossVictorySeq = 0;
  private bossDefeatedInRun = false;
  private floorNumber = 1;
  private totalRoomsClearedAllFloors = 0;
  private bossesDefeatedInRun = 0;
  private activeGuardianName: string | null = null;
  private playtimeAccum = 0;

  // Player state
  private player = {
    x: WORLD_WIDTH / 2,
    y: WORLD_HEIGHT / 2,
    vx: 0,
    vy: 0,
    r: 20,
    facing: 0,
    hp: 120,
    maxHp: 120,
    xp: 0,
    xpToNext: 65,
    level: 1,
    coins: 0,
    damage: 24,
    attackSpeed: 1.85,
    critChance: 0.1,
    critMultiplier: 1.75,
    moveSpeed: 268,
    defense: 2,
    pickupRange: 108,
    lifeSteal: 0,
    penetration: 0,
    eliteBonus: 0,
    regenPerSec: 0,
    dodgeCooldown: 0,
    dodgeCooldownMax: 1.45,
    dodgeTimer: 0,
    dodgeDirX: 1,
    dodgeDirY: 0,
    invulnTimer: 0,
    attackTimer: 0,
    abilityCooldown: 0,
    abilityCooldownMax: 7.5,
    hitFlash: 0,
    animTime: 0,
    voidTrailAccum: 0,
    swingAnim: 0,
    swingSide: 1,
  };

  // Run progression & tracking
  private activeUpgrades: Record<string, number> = {};
  private upgradesCount = 0;
  private activeRelics: string[] = [];
  private runKills = 0;
  private runElites = 0;
  private runDodgedAttacks = 0;
  private runLowHpReached = false;
  private eliteEncounterDamaged = false;
  private elitePresent = false;
  private tutorialMoved = false;
  private tutorialAttacked = false;
  private tutorialDodged = false;
  private newAchievementsBuffer: AchievementDef[] = [];
  private runStoryFragments: string[] = [];
  private activeRelicPending = false;
  private pendingLevelUps = 0;

  // Score & anti-farming guards
  private runScore = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private comboPeak = 1.0;
  private scoredEnemyIds = new Set<number>();
  private scoredRoomKeys = new Set<string>();
  private scoredDepthMilestones = new Set<number>();
  private dodgeScoreCooldown = 0;
  private openedChestRoomIds = new Set<number>();

  // Interactive 8-Step Tutorial state
  private isTutorial = false;
  private tutorialIsReplay = false;
  private tutorialStep: TutorialStepId = 'welcome';
  private tutorialModalOpen = false;
  private tutorialTargetX = WORLD_WIDTH / 2 + 260;
  private tutorialTargetY = WORLD_HEIGHT / 2;
  private tutorialRingTimer = 0;
  private tutorialRingDur = 1.75;
  private tutorialRingActive = false;
  private tutorialRingX = WORLD_WIDTH / 2;
  private tutorialRingY = WORLD_HEIGHT / 2;
  private tutorialRingRadius = 115;
  private tutorialDodgeSuccess = false;
  private tutorialEnemyDefeated = false;
  private tutorialUpgradePicked = false;
  private storyPaused = false;
  private pendingStorySceneId: string | null = null;

  // Entities
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private loot: LootPickup[] = [];
  private slashArcs: SlashArc[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private lightningBolts: LightningBolt[] = [];
  private voidZones: VoidZone[] = [];
  private telegraphs: TelegraphZone[] = [];
  private bossShockwaves: Array<{ x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string }> = [];

  // Input state
  private keys = new Set<string>();
  private mouseWorldX = WORLD_WIDTH / 2 + 120;
  private mouseWorldY = WORLD_HEIGHT / 2;
  private mouseDown = false;
  private touch: TouchInputState = {
    moveX: 0,
    moveY: 0,
    attackHeld: false,
    aimX: 1,
    aimY: 0,
    hasAim: false,
  };
  private queuedDodge = false;
  private queuedAbility = false;
  private queuedAttack = false;

  // Cached ambient stone tile pattern
  private floorPattern: CanvasPattern | null = null;
  private floorPatternType: string = '';

  constructor(
    canvas: HTMLCanvasElement,
    saveProvider: () => SaveData,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.saveProvider = saveProvider;
    this.callbacks = callbacks;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#ffffff',
        life: 0,
        maxLife: 1,
        drag: 0.94,
      });
    }

    this.resize();
    this.attachEvents();
  }

  private getSettings(): GameSettings {
    return this.saveProvider().settings;
  }

  private hasRelic(id: string): boolean {
    return this.activeRelics.includes(id);
  }

  startNewRun(customSeed?: number | null): void {
    const seed = customSeed && customSeed > 0 ? Math.floor(customSeed) : generateRunSeed();
    this.isTutorial = false;
    this.tutorialIsReplay = false;
    this.storyPaused = false;
    this.pendingStorySceneId = null;
    this.floorNumber = 1;
    this.totalRoomsClearedAllFloors = 0;
    this.bossesDefeatedInRun = 0;
    this.activeGuardianName = null;
    this.playtimeAccum = 0;

    this.runScore = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboPeak = 1.0;
    this.scoredEnemyIds.clear();
    this.scoredRoomKeys.clear();
    this.scoredDepthMilestones.clear();
    this.dodgeScoreCooldown = 0;
    this.openedChestRoomIds.clear();
    this.runStoryFragments = [];

    this.rng = new SeededRNG(seed);
    this.dungeon = generateDungeon(seed);
    this.currentRoom = this.dungeon.rooms[this.dungeon.startRoomId];
    this.nextEntityId = 1;
    this.elapsedSeconds = 0;
    this.roomTime = 0;
    this.hitstopTimer = 0;
    this.shakeTime = 0;
    this.doorCooldown = 0.5;
    this.transitionFlash = 0.35;
    this.bossVictorySeq = 0;
    this.bossDefeatedInRun = false;

    this.activeUpgrades = {};
    this.upgradesCount = 0;
    this.activeRelics = [];
    this.runKills = 0;
    this.runElites = 0;
    this.runDodgedAttacks = 0;
    this.runLowHpReached = false;
    this.eliteEncounterDamaged = false;
    this.elitePresent = false;
    this.tutorialMoved = false;
    this.tutorialAttacked = false;
    this.tutorialDodged = false;
    this.newAchievementsBuffer = [];
    this.activeRelicPending = false;
    this.pendingLevelUps = 0;

    const base = computeEffectiveBaseStats(this.saveProvider());
    this.player = {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2 + 40,
      vx: 0,
      vy: 0,
      r: 20,
      facing: -Math.PI / 2,
      hp: base.maxHp,
      maxHp: base.maxHp,
      xp: 0,
      xpToNext: 60,
      level: 1,
      coins: 0,
      damage: base.damage,
      attackSpeed: base.attackSpeed,
      critChance: base.critChance,
      critMultiplier: 1.75,
      moveSpeed: base.moveSpeed,
      defense: base.defense,
      pickupRange: 112,
      lifeSteal: 0,
      penetration: 0,
      eliteBonus: 0,
      regenPerSec: 0,
      dodgeCooldown: 0,
      dodgeCooldownMax: 1.4,
      dodgeTimer: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      invulnTimer: 0.4,
      attackTimer: 0,
      abilityCooldown: 0,
      abilityCooldownMax: 7.5,
      hitFlash: 0,
      animTime: 0,
      voidTrailAccum: 0,
      swingAnim: 0,
      swingSide: 1,
    };

    this.clearRoomEntities();
    this.loadRoom(this.dungeon.startRoomId, null);
    this.runActive = true;
    this.paused = false;
    this.clearInputs();

    this.callbacks.onEventProgress({ type: 'run_started', seed });
    this.emitCheckpoint();
    this.emitHud();
    this.ensureLoop();
  }

  /**
   * Starts the real, interactive 8-step tutorial on the live canvas engine.
   * Respects the player's currently selected control scheme and awards NO
   * score, currency, stats, or achievements while active.
   */
  startTutorial(isReplay: boolean): void {
    this.isTutorial = true;
    this.tutorialIsReplay = isReplay;
    this.tutorialStep = 'welcome';
    this.tutorialModalOpen = true;
    this.tutorialTargetX = WORLD_WIDTH / 2 + 270;
    this.tutorialTargetY = WORLD_HEIGHT / 2;
    this.tutorialRingTimer = 0;
    this.tutorialRingActive = false;
    this.tutorialDodgeSuccess = false;
    this.tutorialEnemyDefeated = false;
    this.tutorialUpgradePicked = false;
    this.storyPaused = false;
    this.pendingStorySceneId = null;

    this.floorNumber = 1;
    this.totalRoomsClearedAllFloors = 0;
    this.bossesDefeatedInRun = 0;
    this.activeGuardianName = null;
    this.runScore = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboPeak = 1.0;
    this.scoredEnemyIds.clear();
    this.scoredRoomKeys.clear();
    this.scoredDepthMilestones.clear();
    this.activeUpgrades = {};
    this.upgradesCount = 0;
    this.activeRelics = [];
    this.runKills = 0;
    this.runElites = 0;
    this.runDodgedAttacks = 0;
    this.bossDefeatedInRun = false;
    this.bossVictorySeq = 0;
    this.newAchievementsBuffer = [];
    this.runStoryFragments = [];

    this.rng = new SeededRNG(424242);
    // Clean, spacious forest training courtyard with NO hazards
    const courtyard: RoomNode = {
      id: 0,
      gx: 0,
      gy: 0,
      type: 'start',
      depth: 0,
      name: 'Training Courtyard',
      modifier: 'none',
      connections: {},
      obstacles: [],
      hazards: [],
      spawns: [],
      chests: [],
      visited: true,
      cleared: true,
      relicDropped: false,
    };
    const nextRoom: RoomNode = {
      id: 1,
      gx: 0,
      gy: -1,
      type: 'combat',
      depth: 1,
      name: 'Outer Archway',
      modifier: 'none',
      connections: { south: 0 },
      obstacles: [],
      hazards: [],
      spawns: [],
      chests: [],
      visited: false,
      cleared: true,
      relicDropped: false,
    };
    this.dungeon = {
      seed: 424242,
      rooms: [courtyard, nextRoom],
      startRoomId: 0,
      bossRoomId: 1,
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
    };
    this.currentRoom = courtyard;
    this.elapsedSeconds = 0;
    this.roomTime = 0;
    this.doorCooldown = 0.25;
    this.transitionFlash = 0.22;

    const base = computeEffectiveBaseStats(this.saveProvider());
    this.player = {
      x: WORLD_WIDTH / 2 - 190,
      y: WORLD_HEIGHT / 2,
      vx: 0,
      vy: 0,
      r: 20,
      facing: 0,
      hp: base.maxHp,
      maxHp: base.maxHp,
      xp: 0,
      xpToNext: 40,
      level: 1,
      coins: 0,
      damage: Math.max(26, base.damage),
      attackSpeed: Math.max(2.0, base.attackSpeed),
      critChance: base.critChance,
      critMultiplier: 1.75,
      moveSpeed: Math.max(275, base.moveSpeed),
      defense: base.defense + 4,
      pickupRange: 135,
      lifeSteal: 0,
      penetration: 0,
      eliteBonus: 0,
      regenPerSec: 6,
      dodgeCooldown: 0,
      dodgeCooldownMax: 1.15,
      dodgeTimer: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      invulnTimer: 0.4,
      attackTimer: 0,
      abilityCooldown: 0,
      abilityCooldownMax: 6.0,
      hitFlash: 0,
      animTime: 0,
      voidTrailAccum: 0,
      swingAnim: 0,
      swingSide: 1,
    };

    this.clearRoomEntities();
    this.buildFloorPattern('start');
    this.runActive = true;
    this.paused = true; // Paused during Welcome step card
    this.clearInputs();
    this.emitHud();
    this.ensureLoop();
  }

  advanceTutorialStep(): void {
    if (!this.isTutorial) return;
    audio.playUiClick();
    if (this.tutorialStep === 'welcome') {
      this.tutorialStep = 'move';
      this.tutorialModalOpen = false;
      this.tutorialTargetX = WORLD_WIDTH / 2 + 250;
      this.tutorialTargetY = WORLD_HEIGHT / 2;
      this.setPaused(false);
    } else if (this.tutorialStep === 'complete') {
      this.isTutorial = false;
      this.tutorialModalOpen = false;
      this.runActive = false;
      this.paused = true;
      this.clearInputs();
      this.callbacks.onTutorialFinish(this.tutorialIsReplay, false);
    }
    this.emitHud();
  }

  skipTutorial(): void {
    if (!this.isTutorial) return;
    audio.playUiClick();
    this.isTutorial = false;
    this.tutorialModalOpen = false;
    this.tutorialRingActive = false;
    this.runActive = false;
    this.paused = true;
    this.clearInputs();
    this.callbacks.onTutorialFinish(this.tutorialIsReplay, true);
  }

  private enterTutorialStep(step: TutorialStepId): void {
    this.tutorialStep = step;
    this.clearInputs();

    if (step === 'combat') {
      this.tutorialEnemyDefeated = false;
      const dummy = this.createEnemy('skeleton', WORLD_WIDTH / 2 + 120, WORLD_HEIGHT / 2, false, 0.72, 1, 0.35, 0.75);
      dummy.hp = 52;
      dummy.maxHp = 52;
      dummy.damage = 4;
      dummy.speed = 62;
      this.enemies.push(dummy);
      this.spawnBurst(dummy.x, dummy.y, '#fbbf24', 14, 150);
      this.spawnFloatingText(dummy.x, dummy.y - 36, 'Training Foe!', '#ffe066', 1.15);
    } else if (step === 'dodge') {
      this.tutorialDodgeSuccess = false;
      this.tutorialRingActive = true;
      this.tutorialRingDur = 1.9;
      this.tutorialRingTimer = 1.9;
      this.tutorialRingX = this.player.x;
      this.tutorialRingY = this.player.y;
      this.tutorialRingRadius = 115;
      audio.playBossTelegraph();
    } else if (step === 'xp') {
      this.tutorialRingActive = false;
      this.player.xp = 0;
      this.player.xpToNext = 40;
      const offsets = [
        { dx: -75, dy: -35 },
        { dx: 75, dy: -35 },
        { dx: 0, dy: 65 },
        { dx: 0, dy: -75 },
      ];
      for (const off of offsets) {
        this.loot.push({
          id: this.nextEntityId++,
          x: Math.max(WALL_THICKNESS + 40, Math.min(WORLD_WIDTH - WALL_THICKNESS - 40, this.player.x + off.dx)),
          y: Math.max(WALL_THICKNESS + 40, Math.min(WORLD_HEIGHT - WALL_THICKNESS - 40, this.player.y + off.dy)),
          vx: 0,
          vy: 0,
          kind: 'xp',
          value: 14,
          bobOffset: Math.random() * Math.PI * 2,
        });
      }
      this.spawnFloatingText(this.player.x, this.player.y - 42, 'Collect XP Orbs!', '#38bdf8', 1.15);
    } else if (step === 'portal') {
      this.currentRoom.connections = { north: 1 };
      this.currentRoom.cleared = true;
      this.doorCooldown = 0.25;
      audio.playPortal();
      this.spawnFloatingText(WORLD_WIDTH / 2, WALL_THICKNESS + 48, 'Portal Open!', '#c084fc', 1.25);
    } else if (step === 'complete') {
      this.tutorialModalOpen = true;
      this.setPaused(true);
      audio.playLevelUp();
    }
    this.emitHud();
  }

  /**
   * Continues the run endlessly onto Floor N+1 after defeating Malakor,
   * preserving build, upgrades, relics, score, and cumulative room depth!
   */
  continueEndlessFloor(): void {
    this.floorNumber += 1;
    this.bossDefeatedInRun = false;
    this.bossVictorySeq = 0;
    this.isTutorial = false;
    const nextSeed = (this.dungeon.seed + this.floorNumber * 7919) % 999999999;
    this.rng = new SeededRNG(nextSeed);
    this.dungeon = generateDungeon(nextSeed);
    this.openedChestRoomIds.clear();
    // Small celebratory restore entering the deeper floor
    this.player.hp = Math.min(this.player.maxHp, Math.round(this.player.hp + this.player.maxHp * 0.35));
    this.loadRoom(this.dungeon.startRoomId, null);
    this.runActive = true;
    this.paused = false;
    this.clearInputs();
    this.spawnFloatingText(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 48, `Floor ${this.floorNumber} · Deeper Rift`, '#ffe066', 1.35);
    this.emitCheckpoint();
    this.emitHud();
    this.ensureLoop();
  }

  /**
   * Exports a safe serializable snapshot of the active run for Continue.
   */
  exportRunSnapshot(): SavedActiveRunSnapshot | null {
    if (!this.runActive || this.isTutorial || this.bossDefeatedInRun || this.player.hp <= 0) {
      return null;
    }
    const p = this.player;
    return {
      seed: this.dungeon.seed,
      floorNumber: this.floorNumber,
      currentRoomId: this.currentRoom.id,
      totalRoomsCleared: this.totalRoomsClearedAllFloors,
      score: Math.round(this.runScore),
      comboPeak: Number(this.comboPeak.toFixed(2)),
      kills: this.runKills,
      elitesDefeated: this.runElites,
      bossesDefeatedInRun: this.bossesDefeatedInRun,
      dodgedAttacks: this.runDodgedAttacks,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      upgradesCount: this.upgradesCount,
      activeUpgrades: { ...this.activeUpgrades },
      activeRelics: [...this.activeRelics],
      lowHpReached: this.runLowHpReached,
      player: {
        hp: Math.max(1, Math.round(p.hp)),
        maxHp: Math.round(p.maxHp),
        xp: Math.round(p.xp),
        xpToNext: Math.round(p.xpToNext),
        level: p.level,
        coins: p.coins,
        damage: p.damage,
        attackSpeed: p.attackSpeed,
        critChance: p.critChance,
        critMultiplier: p.critMultiplier,
        moveSpeed: p.moveSpeed,
        defense: p.defense,
        pickupRange: p.pickupRange,
        lifeSteal: p.lifeSteal,
        penetration: p.penetration,
        eliteBonus: p.eliteBonus,
        regenPerSec: p.regenPerSec,
        dodgeCooldownMax: p.dodgeCooldownMax,
        abilityCooldownMax: p.abilityCooldownMax,
      },
      roomClearedIds: this.dungeon.rooms.filter((r) => r.cleared).map((r) => r.id),
      roomVisitedIds: this.dungeon.rooms.filter((r) => r.visited).map((r) => r.id),
      openedChestRoomIds: Array.from(this.openedChestRoomIds),
      savedAt: Date.now(),
    };
  }

  private emitCheckpoint(): void {
    if (this.isTutorial || !this.runActive) return;
    const snap = this.exportRunSnapshot();
    if (snap) {
      this.callbacks.onRunCheckpoint(snap);
    }
  }

  /**
   * Restores a previously saved active run cleanly so the player can Continue.
   */
  resumeFromSnapshot(snap: SavedActiveRunSnapshot): void {
    this.isTutorial = false;
    this.tutorialIsReplay = false;
    this.storyPaused = false;
    this.pendingStorySceneId = null;
    this.floorNumber = Math.max(1, snap.floorNumber);
    this.totalRoomsClearedAllFloors = snap.totalRoomsCleared;
    this.bossesDefeatedInRun = snap.bossesDefeatedInRun;
    this.runScore = snap.score;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboPeak = snap.comboPeak || 1.0;
    this.scoredEnemyIds.clear();
    this.scoredRoomKeys.clear();
    this.scoredDepthMilestones.clear();
    this.dodgeScoreCooldown = 0;
    this.runStoryFragments = [];

    this.rng = new SeededRNG(snap.seed);
    this.dungeon = generateDungeon(snap.seed);
    const clearedSet = new Set(snap.roomClearedIds);
    const visitedSet = new Set(snap.roomVisitedIds);
    this.openedChestRoomIds = new Set(snap.openedChestRoomIds);

    for (const room of this.dungeon.rooms) {
      room.visited = visitedSet.has(room.id) || room.type === 'start';
      if (clearedSet.has(room.id)) {
        room.cleared = true;
        room.relicDropped = true;
        this.scoredRoomKeys.add(`${this.floorNumber}:${room.id}`);
      }
      if (this.openedChestRoomIds.has(room.id)) {
        for (const ch of room.chests) ch.opened = true;
      }
      if (room.visited) {
        this.scoredDepthMilestones.add(this.floorNumber * 100 + room.depth);
      }
    }

    this.activeUpgrades = { ...snap.activeUpgrades };
    this.upgradesCount = snap.upgradesCount;
    this.activeRelics = [...snap.activeRelics];
    this.runKills = snap.kills;
    this.runElites = snap.elitesDefeated;
    this.runDodgedAttacks = snap.dodgedAttacks;
    this.runLowHpReached = snap.lowHpReached;
    this.elapsedSeconds = snap.elapsedSeconds;
    this.bossDefeatedInRun = false;
    this.bossVictorySeq = 0;
    this.newAchievementsBuffer = [];
    this.activeRelicPending = false;
    this.pendingLevelUps = 0;

    this.player = {
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2 + 20,
      vx: 0,
      vy: 0,
      r: 20,
      facing: -Math.PI / 2,
      ...snap.player,
      dodgeCooldown: 0,
      dodgeTimer: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      invulnTimer: 0.7,
      attackTimer: 0,
      abilityCooldown: 0,
      hitFlash: 0,
      animTime: 0,
      voidTrailAccum: 0,
      swingAnim: 0,
      swingSide: 1,
    };

    const targetRoomId = this.dungeon.rooms[snap.currentRoomId] ? snap.currentRoomId : this.dungeon.startRoomId;
    this.loadRoom(targetRoomId, null);
    this.runActive = true;
    this.paused = false;
    this.clearInputs();
    this.emitHud();
    this.ensureLoop();
  }

  recordUnlockedAchievement(def: AchievementDef): void {
    this.newAchievementsBuffer.push(def);
  }

  recordStoryFragment(loreId: string): void {
    if (!this.runStoryFragments.includes(loreId)) {
      this.runStoryFragments.push(loreId);
    }
  }

  resumeAfterStory(): void {
    this.storyPaused = false;
    this.pendingStorySceneId = null;
    if (this.runActive) {
      this.setPaused(false);
    }
  }

  private getComboMultiplier(): number {
    return Math.min(SCORE_CONFIG.maxComboMultiplier, 1 + Math.max(0, this.comboCount - 1) * SCORE_CONFIG.comboStep);
  }

  private addScore(basePoints: number, label?: string, x?: number, y?: number, useCombo = false): number {
    if (this.isTutorial || basePoints <= 0) return 0;
    const mult = useCombo ? this.getComboMultiplier() : 1;
    const awarded = Math.round(basePoints * mult);
    this.runScore += awarded;
    if (label && x !== undefined && y !== undefined) {
      this.spawnFloatingText(x, y, `${label} +${awarded}`, '#fde047', 0.92);
    }
    return awarded;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearInputs();
    } else if (this.runActive) {
      this.lastTimestamp = performance.now();
      this.ensureLoop();
    }
  }

  stopRun(): void {
    this.runActive = false;
    this.paused = true;
    this.clearInputs();
  }

  setTouchInput(input: Partial<TouchInputState>): void {
    Object.assign(this.touch, input);
  }

  triggerDodge(): void {
    this.queuedDodge = true;
  }

  triggerAbility(): void {
    this.queuedAbility = true;
  }

  triggerAttack(): void {
    this.queuedAttack = true;
  }

  applyUpgrade(id: string): void {
    this.activeUpgrades[id] = (this.activeUpgrades[id] || 0) + 1;
    this.upgradesCount++;
    const p = this.player;

    switch (id) {
      case 'dmg_edge':
        p.damage *= 1.2;
        break;
      case 'atk_swift':
        p.attackSpeed *= 1.16;
        break;
      case 'max_hp':
        p.maxHp += 30;
        p.hp = Math.min(p.maxHp, p.hp + 30);
        break;
      case 'move_spd':
        p.moveSpeed = Math.min(440, p.moveSpeed * 1.12);
        break;
      case 'crit_chance':
        p.critChance = Math.min(0.85, p.critChance + 0.1);
        break;
      case 'dodge_cd':
        p.dodgeCooldownMax = Math.max(0.55, p.dodgeCooldownMax * 0.82);
        break;
      case 'life_steal':
        p.lifeSteal = Math.min(0.35, p.lifeSteal + 0.05);
        break;
      case 'pierce':
        p.penetration += 1;
        break;
      case 'xp_magnet':
        p.pickupRange = Math.min(340, p.pickupRange * 1.48);
        break;
      case 'ability_cd':
        p.abilityCooldownMax = Math.max(2.6, p.abilityCooldownMax * 0.82);
        break;
      case 'armor':
        p.defense += 6;
        break;
      case 'elite_bane':
        p.eliteBonus += 0.28;
        break;
      case 'crushing_crit':
        p.critMultiplier += 0.35;
        break;
      case 'vital_mend':
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
        p.regenPerSec += 1.5;
        break;
    }

    audio.playUiClick();
    this.spawnFloatingText(p.x, p.y - 34, 'Power Granted', '#fbbf24', 1.1);

    if (this.isTutorial) {
      if (this.tutorialStep === 'upgrade') {
        this.tutorialUpgradePicked = true;
        this.setPaused(false);
        this.enterTutorialStep('portal');
        return;
      }
      this.setPaused(false);
      this.emitHud();
      return;
    }

    this.callbacks.onEventProgress({ type: 'upgrade_chosen', totalUpgrades: this.upgradesCount });

    if (this.pendingLevelUps > 0) {
      this.pendingLevelUps--;
      this.callbacks.onLevelUp(rollUpgradeChoices(this.rng, this.activeUpgrades, 3));
      return;
    }
    if (this.activeRelicPending) {
      this.activeRelicPending = false;
      this.callbacks.onRelicSelect(rollRelicChoices(this.rng, this.activeRelics, 3));
      return;
    }

    this.emitCheckpoint();
    this.setPaused(false);
    this.emitHud();
  }

  applyRelic(relicId: string): void {
    const relic = getRelicById(relicId);
    if (!relic) {
      this.setPaused(false);
      return;
    }
    if (!this.activeRelics.includes(relicId)) {
      this.activeRelics.push(relicId);
    }

    const p = this.player;
    // Apply immediate relic trade-offs
    switch (relicId) {
      case 'blood_echo':
        p.maxHp = Math.max(60, Math.round(p.maxHp * 0.9));
        p.hp = Math.min(p.hp, p.maxHp);
        break;
      case 'storm_chain':
        p.attackSpeed *= 0.94;
        break;
      case 'voidstep':
        p.dodgeCooldownMax *= 1.12;
        break;
      case 'soul_forge':
        p.moveSpeed *= 0.94;
        break;
      case 'greed_sigil':
        // Enemy scaling applies dynamically when spawning/calculating difficulty
        break;
      case 'cinder_heart':
        p.defense = Math.max(0, p.defense - 4);
        break;
    }

    audio.playRelic();
    this.spawnBurst(p.x, p.y, relic.accent, 22, 180);
    this.spawnFloatingText(p.x, p.y - 40, relic.name, relic.accent, 1.25);
    this.callbacks.onEventProgress({ type: 'relic_chosen', relicId });

    if (this.pendingLevelUps > 0) {
      this.pendingLevelUps--;
      this.callbacks.onLevelUp(rollUpgradeChoices(this.rng, this.activeUpgrades, 3));
      return;
    }

    this.setPaused(false);
    this.emitHud();
  }

  private clearInputs(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.touch.moveX = 0;
    this.touch.moveY = 0;
    this.touch.attackHeld = false;
    this.queuedDodge = false;
    this.queuedAbility = false;
    this.queuedAttack = false;
  }

  private clearRoomEntities(): void {
    this.enemies = [];
    this.projectiles = [];
    this.loot = [];
    this.slashArcs = [];
    this.lightningBolts = [];
    this.voidZones = [];
    this.telegraphs = [];
    this.bossShockwaves = [];
  }

  private loadRoom(roomId: number, fromDirection: Direction | null): void {
    const room = this.dungeon.rooms[roomId];
    if (!room) return;
    this.currentRoom = room;
    room.visited = true;
    this.roomTime = 0;
    this.clearRoomEntities();
    this.doorCooldown = 0.55;
    this.transitionFlash = 0.28;
    this.elitePresent = false;
    this.eliteEncounterDamaged = false;

    // Position player near opposite entrance doorway
    if (fromDirection === 'north') {
      this.player.x = WORLD_WIDTH / 2;
      this.player.y = WORLD_HEIGHT - WALL_THICKNESS - 52;
    } else if (fromDirection === 'south') {
      this.player.x = WORLD_WIDTH / 2;
      this.player.y = WALL_THICKNESS + 52;
    } else if (fromDirection === 'east') {
      this.player.x = WALL_THICKNESS + 52;
      this.player.y = WORLD_HEIGHT / 2;
    } else if (fromDirection === 'west') {
      this.player.x = WORLD_WIDTH - WALL_THICKNESS - 52;
      this.player.y = WORLD_HEIGHT / 2;
    } else {
      this.player.x = WORLD_WIDTH / 2;
      this.player.y = WORLD_HEIGHT / 2 + 20;
    }

    // Spawn unopened chests in treasure room
    if (room.type === 'treasure') {
      for (const ch of room.chests) {
        if (!ch.opened) {
          this.loot.push({
            id: this.nextEntityId++,
            x: ch.x,
            y: ch.y,
            vx: 0,
            vy: 0,
            kind: 'chest',
            value: 1,
            bobOffset: Math.random() * Math.PI * 2,
          });
        }
      }
      // Also drop a small healing vial in treasure room
      this.loot.push({
        id: this.nextEntityId++,
        x: WORLD_WIDTH / 2,
        y: WORLD_HEIGHT / 2 + 54,
        vx: 0,
        vy: 0,
        kind: 'heal',
        value: Math.round(this.player.maxHp * 0.35),
        bobOffset: 0,
      });
    }

    // Spawn enemies if room is not yet cleared
    this.activeGuardianName = null;
    if (!room.cleared && room.spawns.length > 0) {
      const greedHpMult = this.hasRelic('greed_sigil') ? 1.22 : 1.0;
      const greedDmgMult = this.hasRelic('greed_sigil') ? 1.15 : 1.0;
      const floorScale = 1 + (this.floorNumber - 1) * 0.42;
      const depthScale = floorScale + room.depth * 0.14;
      const speedMod = room.modifier === 'hasted_foes' ? 1.16 : 1.0;
      const bloodMod = room.modifier === 'blood_mist' ? 1.18 : 1.0;

      for (const sp of room.spawns) {
        const enemy = this.createEnemy(sp.kind, sp.x, sp.y, sp.isElite, depthScale, greedHpMult, greedDmgMult * bloodMod, speedMod);
        this.enemies.push(enemy);
        if (sp.isElite) this.elitePresent = true;
      }

      if (!this.isTutorial && room.type === 'elite') {
        const guardianId = (this.floorNumber + room.id) % 2 === 0 ? 'vesper' : 'bren';
        this.activeGuardianName = guardianId === 'vesper' ? 'Vespera, Glass Cantor' : 'Bramble-Oath Bren';
        this.callbacks.onEventProgress({ type: 'elite_entered', guardianId });
      }
      if (!this.isTutorial && room.type === 'boss') {
        this.activeGuardianName = 'Malakor, the Rift Warden';
        this.callbacks.onEventProgress({ type: 'boss_entered' });
      }
    }

    // Award one-time depth milestone bonus in real runs
    if (!this.isTutorial && room.depth > 0) {
      const milestoneKey = this.floorNumber * 100 + room.depth;
      if (!this.scoredDepthMilestones.has(milestoneKey)) {
        this.scoredDepthMilestones.add(milestoneKey);
        const bonus = this.addScore(
          SCORE_CONFIG.depthMilestone * Math.min(3, this.floorNumber),
          'Depth',
          WORLD_WIDTH / 2,
          WORLD_HEIGHT / 2 - 90,
          false
        );
        this.callbacks.onEventProgress({
          type: 'depth_reached',
          depth: (this.floorNumber - 1) * 7 + room.depth,
          score: bonus,
        });
      }
    }

    // Rebuild cached stone floor texture matching room type
    this.buildFloorPattern(room.type);
    this.emitCheckpoint();
    this.emitHud();
  }

  private createEnemy(
    kind: Enemy['kind'],
    x: number,
    y: number,
    isElite: boolean,
    depthScale: number,
    hpMult: number,
    dmgMult: number,
    speedMod: number
  ): Enemy {
    const eliteHp = isElite ? 2.15 : 1.0;
    const eliteDmg = isElite ? 1.38 : 1.0;

    if (kind === 'boss') {
      const maxHp = Math.round(690 * Math.max(1, depthScale * 0.88) * hpMult);
      return {
        id: this.nextEntityId++,
        kind: 'boss',
        isElite: false,
        x,
        y,
        vx: 0,
        vy: 0,
        r: 44,
        hp: maxHp,
        maxHp,
        damage: Math.round(24 * dmgMult),
        speed: 112,
        facing: Math.PI / 2,
        state: 'chase',
        stateTimer: 1.0,
        cooldown: 1.1,
        hitFlash: 0,
        burnTimer: 0,
        burnTick: 0,
        attackAngle: 0,
        targetX: x,
        targetY: y,
        bossPattern: 0,
        bossPhase: 1,
        animTime: 0,
      };
    }

    if (kind === 'skeleton') {
      const maxHp = Math.round(54 * depthScale * eliteHp * hpMult);
      return {
        id: this.nextEntityId++,
        kind,
        isElite,
        x,
        y,
        vx: 0,
        vy: 0,
        r: isElite ? 24 : 18,
        hp: maxHp,
        maxHp,
        damage: Math.round(13 * depthScale * eliteDmg * dmgMult),
        speed: (isElite ? 128 : 114) * speedMod,
        facing: 0,
        state: 'chase',
        stateTimer: 0,
        cooldown: this.rng.range(0.5, 1.0),
        hitFlash: 0,
        burnTimer: 0,
        burnTick: 0,
        attackAngle: 0,
        targetX: x,
        targetY: y,
        bossPattern: 0,
        bossPhase: 1,
        animTime: this.rng.range(0, 6),
      };
    }

    if (kind === 'cultist') {
      const maxHp = Math.round(44 * depthScale * eliteHp * hpMult);
      return {
        id: this.nextEntityId++,
        kind,
        isElite,
        x,
        y,
        vx: 0,
        vy: 0,
        r: isElite ? 24 : 18,
        hp: maxHp,
        maxHp,
        damage: Math.round(14 * depthScale * eliteDmg * dmgMult),
        speed: (isElite ? 105 : 96) * speedMod,
        facing: 0,
        state: 'chase',
        stateTimer: 0,
        cooldown: this.rng.range(0.8, 1.5),
        hitFlash: 0,
        burnTimer: 0,
        burnTick: 0,
        attackAngle: 0,
        targetX: x,
        targetY: y,
        bossPattern: 0,
        bossPhase: 1,
        animTime: this.rng.range(0, 6),
      };
    }

    // Shadow Hound (fast charger)
    const maxHp = Math.round(48 * depthScale * eliteHp * hpMult);
    return {
      id: this.nextEntityId++,
      kind: 'hound',
      isElite,
      x,
      y,
      vx: 0,
      vy: 0,
      r: isElite ? 23 : 17,
      hp: maxHp,
      maxHp,
      damage: Math.round(16 * depthScale * eliteDmg * dmgMult),
      speed: (isElite ? 168 : 154) * speedMod,
      facing: 0,
      state: 'chase',
      stateTimer: 0,
      cooldown: this.rng.range(0.6, 1.2),
      hitFlash: 0,
      burnTimer: 0,
      burnTick: 0,
      attackAngle: 0,
      targetX: x,
      targetY: y,
      bossPattern: 0,
      bossPhase: 1,
      animTime: this.rng.range(0, 6),
    };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (k === 'escape' || k === 'p') {
      if (this.runActive && !this.paused) {
        this.callbacks.onPauseRequest();
      }
      return;
    }
    this.keys.add(k);
    if (k === ' ' || k === 'shift') this.queuedDodge = true;
    if (k === 'k' || k === 'e' || k === 'q') this.queuedAbility = true;
    if (k === 'j') this.queuedAttack = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleBlur = (): void => {
    this.clearInputs();
    if (this.runActive && !this.paused) {
      this.callbacks.onPauseRequest();
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    this.mouseWorldX = (cx - this.viewOffsetX) / this.viewScale;
    this.mouseWorldY = (cy - this.viewOffsetY) / this.viewScale;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.paused || !this.runActive) return;
    if (e.button === 0) {
      this.mouseDown = true;
      this.queuedAttack = true;
    } else if (e.button === 2) {
      this.queuedAbility = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private attachEvents(): void {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  resize = (): void => {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(height * this.dpr));

    // Fit 1280x720 arena preserving 16:9 ratio cleanly inside viewport
    const scaleX = width / WORLD_WIDTH;
    const scaleY = height / WORLD_HEIGHT;
    this.viewScale = Math.min(scaleX, scaleY);
    this.viewOffsetX = (width - WORLD_WIDTH * this.viewScale) / 2;
    this.viewOffsetY = (height - WORLD_HEIGHT * this.viewScale) / 2;
  };

  private ensureLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick);
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (!this.paused && this.runActive) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.update(dt);
      }
    }

    if (this.runActive) {
      this.render();
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }
  };

  private update(dt: number): void {
    this.elapsedSeconds += dt;
    this.roomTime += dt;
    if (this.doorCooldown > 0) this.doorCooldown -= dt;
    if (this.transitionFlash > 0) this.transitionFlash = Math.max(0, this.transitionFlash - dt * 1.8);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.dodgeScoreCooldown > 0) this.dodgeScoreCooldown -= dt;

    // Combo window decay (capped multiplier, resets cleanly when idle)
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.comboTimer = 0;
      }
    }

    // Real session playtime tracking (outside tutorial)
    if (!this.isTutorial) {
      this.playtimeAccum += dt;
      if (this.playtimeAccum >= 5) {
        const secs = Math.floor(this.playtimeAccum);
        this.playtimeAccum -= secs;
        this.callbacks.onEventProgress({ type: 'playtime_tick', seconds: secs });
      }
    }

    // Boss victory celebration delay before modal
    if (this.bossVictorySeq > 0) {
      this.bossVictorySeq -= dt;
      this.updateVfx(dt);
      if (this.bossVictorySeq <= 0) {
        this.finishRun(true);
      }
      return;
    }

    this.telegraphs = [];
    this.updatePlayer(dt);

    // Tutorial interactive step checks
    if (this.isTutorial) {
      this.updateTutorialLogic(dt);
    }

    this.updateHazards(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateVoidZones(dt);
    this.updateLoot(dt);
    this.updateVfx(dt);
    this.checkRoomCompletionAndDoors();
  }

  private updateTutorialLogic(dt: number): void {
    const p = this.player;
    if (this.tutorialStep === 'move') {
      const d = Math.hypot(p.x - this.tutorialTargetX, p.y - this.tutorialTargetY);
      if (d < 52) {
        audio.playXp();
        this.spawnBurst(this.tutorialTargetX, this.tutorialTargetY, '#fbbf24', 18, 170);
        this.spawnFloatingText(p.x, p.y - 38, 'Nice Move!', '#4ade80', 1.2);
        this.enterTutorialStep('combat');
      }
    } else if (this.tutorialStep === 'combat') {
      if (this.tutorialEnemyDefeated && this.enemies.length === 0) {
        this.enterTutorialStep('dodge');
      }
    } else if (this.tutorialStep === 'dodge') {
      if (!this.tutorialRingActive) return;
      this.tutorialRingTimer -= dt;
      const inside = Math.hypot(p.x - this.tutorialRingX, p.y - this.tutorialRingY) <= this.tutorialRingRadius;
      if (p.dodgeTimer > 0 && inside) {
        // Player actively pressed dodge during the telegraphed warning!
        this.tutorialDodgeSuccess = true;
      }
      if (this.tutorialRingTimer <= 0) {
        this.bossShockwaves.push({
          x: this.tutorialRingX,
          y: this.tutorialRingY,
          r: 18,
          maxR: this.tutorialRingRadius,
          life: 0.35,
          maxLife: 0.35,
          color: '#ff5c72',
        });
        audio.playHit(false);
        if (this.tutorialDodgeSuccess || !inside) {
          this.tutorialRingActive = false;
          this.spawnFloatingText(p.x, p.y - 40, 'Great Dodge!', '#38bdf8', 1.25);
          this.enterTutorialStep('xp');
        } else {
          // Gentle reminder ring repeats until the player actually dodges
          this.spawnFloatingText(p.x, p.y - 40, 'Try Dodge (Space)!', '#ffe066', 1.1);
          this.tutorialRingTimer = this.tutorialRingDur;
          this.tutorialRingX = p.x;
          this.tutorialRingY = p.y;
          this.tutorialDodgeSuccess = false;
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (p.dodgeCooldown > 0) p.dodgeCooldown -= dt;
    if (p.abilityCooldown > 0) p.abilityCooldown -= dt;
    if (p.swingAnim > 0) p.swingAnim -= dt;

    if (p.regenPerSec > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.regenPerSec * dt);
    }

    // Gather movement vector from keyboard + touch
    let mx = this.touch.moveX;
    let my = this.touch.moveY;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    if (len > 0.15) this.tutorialMoved = true;

    // Handle Dodge
    if (this.queuedDodge) {
      this.queuedDodge = false;
      if (p.dodgeCooldown <= 0 && p.dodgeTimer <= 0) {
        p.dodgeTimer = 0.24;
        p.invulnTimer = 0.34;
        p.dodgeCooldown = p.dodgeCooldownMax;
        if (len > 0.1) {
          p.dodgeDirX = mx;
          p.dodgeDirY = my;
        } else {
          p.dodgeDirX = Math.cos(p.facing);
          p.dodgeDirY = Math.sin(p.facing);
        }
        p.voidTrailAccum = 0;
        this.tutorialDodged = true;
        audio.playDodge();
        this.spawnBurst(p.x, p.y, '#9d5cff', 10, 120);
      }
    }

    // Handle Special Ability (Rift Nova)
    if (this.queuedAbility) {
      this.queuedAbility = false;
      if (p.abilityCooldown <= 0) {
        this.castRiftNova();
      }
    }

    // Movement update
    if (p.dodgeTimer > 0) {
      p.dodgeTimer -= dt;
      const dashSpeed = 620;
      p.vx = p.dodgeDirX * dashSpeed;
      p.vy = p.dodgeDirY * dashSpeed;
      if (this.hasRelic('voidstep')) {
        p.voidTrailAccum += dt;
        if (p.voidTrailAccum >= 0.055) {
          p.voidTrailAccum = 0;
          this.voidZones.push({
            x: p.x,
            y: p.y,
            r: 36,
            life: 2.3,
            maxLife: 2.3,
            tickTimer: 0.05,
            damage: Math.max(12, Math.round(p.damage * 0.52)),
            color: '#9d5cff',
          });
        }
      }
      if (Math.random() < 0.7) {
        this.spawnParticle(p.x, p.y, -p.vx * 0.12, -p.vy * 0.12, 8, '#6cb8ff', 0.22);
      }
    } else {
      p.vx = mx * p.moveSpeed;
      p.vy = my * p.moveSpeed;
    }

    this.moveCircleWithCollisions(p, p.vx * dt, p.vy * dt);

    // Control scheme aiming & attacking behavior
    const scheme = this.getSettings().controlScheme;
    if (scheme === 'easy') {
      const target = this.findNearestEnemy(p.x, p.y, 260);
      if (target) {
        p.facing = Math.atan2(target.y - p.y, target.x - p.x);
        const dist = Math.hypot(target.x - p.x, target.y - p.y);
        if (dist <= 165 && p.attackTimer <= 0 && p.dodgeTimer <= 0) {
          this.performPlayerAttack(p.facing);
        }
      } else if (len > 0.15) {
        p.facing = Math.atan2(my, mx);
      }
      // Also allow manual attack button/click/key even in Easy mode
      if ((this.queuedAttack || this.mouseDown || this.touch.attackHeld) && p.attackTimer <= 0 && p.dodgeTimer <= 0) {
        this.performPlayerAttack(p.facing);
      }
      this.queuedAttack = false;
    } else {
      // Scheme B: Manual Combat
      if (this.touch.hasAim && Math.hypot(this.touch.aimX, this.touch.aimY) > 0.2) {
        p.facing = Math.atan2(this.touch.aimY, this.touch.aimX);
      } else if (this.mouseDown || (this.keys.size === 0 && !this.touch.moveX && !this.touch.moveY)) {
        p.facing = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);
      } else if (len > 0.15) {
        p.facing = Math.atan2(my, mx);
      }

      if ((this.queuedAttack || this.touch.attackHeld || this.mouseDown) && p.attackTimer <= 0 && p.dodgeTimer <= 0) {
        this.performPlayerAttack(p.facing);
      }
      this.queuedAttack = false;
    }
  }

  private findNearestEnemy(x: number, y: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private getEffectivePlayerDamage(targetIsEliteOrBoss: boolean): { amount: number; crit: boolean } {
    const p = this.player;
    let dmg = p.damage;
    if (this.hasRelic('blood_echo') && p.hp < p.maxHp * 0.5) {
      dmg *= 1.55;
    }
    if (targetIsEliteOrBoss && p.eliteBonus > 0) {
      dmg *= 1 + p.eliteBonus;
    }
    if (this.currentRoom.modifier === 'blood_mist') {
      dmg *= 1.18;
    }
    const crit = Math.random() < p.critChance;
    if (crit) dmg *= p.critMultiplier;
    return { amount: Math.max(1, Math.round(dmg)), crit };
  }

  private performPlayerAttack(angle: number): void {
    const p = this.player;
    p.attackTimer = 1 / Math.max(0.5, p.attackSpeed);
    p.swingAnim = 0.2;
    p.swingSide *= -1;
    this.tutorialAttacked = true;

    const range = 112;
    const spread = Math.PI * 0.72;
    const isCritPreview = Math.random() < p.critChance;

    audio.playSlash(isCritPreview);
    this.slashArcs.push({
      x: p.x,
      y: p.y,
      angle,
      radius: range,
      spread,
      life: 0.16,
      maxLife: 0.16,
      crit: isCritPreview,
      color: isCritPreview ? '#d4a656' : '#9d5cff',
    });

    // If penetration upgrade active, also launch a slender rift blade wave projectile!
    if (p.penetration > 0) {
      const boltDmg = this.getEffectivePlayerDamage(false);
      this.projectiles.push({
        x: p.x + Math.cos(angle) * 24,
        y: p.y + Math.sin(angle) * 24,
        vx: Math.cos(angle) * 560,
        vy: Math.sin(angle) * 560,
        r: 9,
        damage: Math.round(boltDmg.amount * 0.62),
        fromPlayer: true,
        color: '#9d5cff',
        life: 0.55,
        penetrationLeft: p.penetration,
        hitIds: new Set(),
        isCrit: boltDmg.crit,
      });
    }

    // Melee hit detection
    let hitAny = false;
    for (const e of [...this.enemies]) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.r) continue;
      const angTo = Math.atan2(dy, dx);
      if (Math.abs(normalizeAngle(angTo - angle)) <= spread * 0.56 || dist < e.r + 22) {
        const dmg = this.getEffectivePlayerDamage(e.isElite || e.kind === 'boss');
        const force = (dmg.crit ? 260 : 165) * (e.kind === 'boss' ? 0.15 : 1);
        this.damageEnemy(e, dmg.amount, dmg.crit, Math.cos(angTo) * force, Math.sin(angTo) * force);
        hitAny = true;
      }
    }

    if (hitAny && this.saveProvider().settings.screenShake) {
      this.shake(0.08, 3.2);
    }
  }

  private castRiftNova(): void {
    const p = this.player;
    p.abilityCooldown = p.abilityCooldownMax;
    const cinder = this.hasRelic('cinder_heart');
    const radius = cinder ? 225 : 168;
    const color = cinder ? '#ff8a4c' : '#9d5cff';

    audio.playAbility();
    this.shake(0.2, 7.5);
    this.hitstopTimer = 0.04;
    this.bossShockwaves.push({ x: p.x, y: p.y, r: 24, maxR: radius, life: 0.34, maxLife: 0.34, color });
    this.spawnBurst(p.x, p.y, color, 26, 260);

    if (cinder) {
      this.voidZones.push({
        x: p.x,
        y: p.y,
        r: radius * 0.72,
        life: 3.0,
        maxLife: 3.0,
        tickTimer: 0.2,
        damage: Math.round(p.damage * 0.45),
        color: '#ff8a4c',
      });
    }

    for (const e of [...this.enemies]) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + e.r) {
        const ang = Math.atan2(dy, dx);
        const dmg = this.getEffectivePlayerDamage(e.isElite || e.kind === 'boss');
        const total = Math.round(dmg.amount * 2.05);
        this.damageEnemy(e, total, true, Math.cos(ang) * (e.kind === 'boss' ? 80 : 320), Math.sin(ang) * (e.kind === 'boss' ? 80 : 320));
        if (cinder) {
          e.burnTimer = 3.2;
        }
      }
    }
  }

  private damageEnemy(e: Enemy, amount: number, crit: boolean, knockX: number, knockY: number, fromChain = false): void {
    if (e.hp <= 0) return;
    e.hp -= amount;
    e.hitFlash = 0.12;
    e.vx += knockX;
    e.vy += knockY;

    audio.playHit(crit);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 16,
      e.y - e.r - 10,
      crit ? `${amount}!` : `${amount}`,
      crit ? '#ffd478' : '#f2ede4',
      crit ? 1.24 : 0.96
    );
    this.spawnBurst(e.x, e.y, crit ? '#ffd478' : '#d8c8f5', crit ? 10 : 5, crit ? 190 : 120);

    if (crit && !fromChain) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      if (this.hasRelic('storm_chain')) {
        this.triggerStormChain(e, Math.round(amount * 0.6));
      }
    }

    if (this.player.lifeSteal > 0 && !fromChain) {
      const heal = Math.max(1, Math.round(amount * this.player.lifeSteal));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private triggerStormChain(origin: Enemy, dmg: number): void {
    const others = this.enemies
      .filter((o) => o.id !== origin.id && o.hp > 0 && Math.hypot(o.x - origin.x, o.y - origin.y) <= 230)
      .sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y))
      .slice(0, 3);

    for (const target of others) {
      this.lightningBolts.push({
        points: this.buildJaggedLine(origin.x, origin.y, target.x, target.y),
        life: 0.22,
        maxLife: 0.22,
        color: '#6cb8ff',
      });
      this.damageEnemy(target, dmg, false, 0, 0, true);
    }
  }

  private killEnemy(e: Enemy): void {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    const isBoss = e.kind === 'boss';
    audio.playEnemyDeath(e.isElite || isBoss);
    this.spawnBurst(
      e.x,
      e.y,
      isBoss ? '#c084fc' : e.isElite ? '#fbbf24' : '#ff5c72',
      isBoss ? 48 : e.isElite ? 26 : 14,
      isBoss ? 320 : 210
    );

    if (e.isElite || isBoss) {
      this.hitstopTimer = isBoss ? 0.09 : 0.055;
      this.shake(isBoss ? 0.45 : 0.22, isBoss ? 12 : 6.5);
    }

    // Tutorial combat step: no score, currency, stats, or achievements awarded!
    if (this.isTutorial) {
      this.tutorialEnemyDefeated = true;
      this.spawnFloatingText(e.x, e.y - 30, 'Enemy Defeated!', '#4ade80', 1.2);
      return;
    }

    this.runKills++;

    // Prevent double-scoring the same enemy instance
    let scoreGained = 0;
    if (!this.scoredEnemyIds.has(e.id)) {
      this.scoredEnemyIds.add(e.id);
      this.comboCount = Math.min(20, this.comboCount + 1);
      this.comboTimer = SCORE_CONFIG.comboWindowSeconds;
      this.comboPeak = Math.max(this.comboPeak, this.getComboMultiplier());

      const basePts = isBoss
        ? SCORE_CONFIG.bossDefeat
        : e.isElite
          ? SCORE_CONFIG.eliteEnemy
          : SCORE_CONFIG.ordinaryEnemy;
      scoreGained = this.addScore(
        basePts,
        isBoss ? 'BOSS' : e.isElite ? 'ELITE' : undefined,
        e.x,
        e.y - e.r - 22,
        true
      );
    }

    // Soul Forge relic healing proc
    if (this.hasRelic('soul_forge') && Math.random() < 0.28) {
      const heal = Math.round(this.player.maxHp * 0.1);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.spawnFloatingText(this.player.x, this.player.y - 34, `+${heal}`, '#34d399', 1.0);
    }

    // Drop XP & Coins
    const xpMult = this.currentRoom.modifier === 'hasted_foes' ? 1.15 : 1.0;
    const xpVal = Math.round((isBoss ? 180 : e.isElite ? 68 : e.kind === 'skeleton' ? 22 : 26) * xpMult);
    const xpOrbs = isBoss ? 10 : e.isElite ? 5 : 2;
    for (let i = 0; i < xpOrbs; i++) {
      this.spawnLoot(e.x, e.y, 'xp', Math.max(4, Math.round(xpVal / xpOrbs)));
    }

    const coinMult =
      (this.currentRoom.modifier === 'rich_vein' ? 1.4 : 1.0) *
      (this.hasRelic('greed_sigil') ? 1.65 : 1.0) *
      computeEffectiveBaseStats(this.saveProvider()).goldMultiplier;
    const coinVal = Math.round((isBoss ? 90 : e.isElite ? 32 : 8 + this.currentRoom.depth * 2) * coinMult);
    const coinCount = isBoss ? 8 : e.isElite ? 4 : 1;
    for (let i = 0; i < coinCount; i++) {
      this.spawnLoot(e.x, e.y, 'coin', Math.max(2, Math.round(coinVal / coinCount)));
    }

    if (!isBoss && Math.random() < (e.isElite ? 0.65 : 0.14)) {
      this.spawnLoot(e.x, e.y, 'heal', Math.round(this.player.maxHp * (e.isElite ? 0.25 : 0.16)));
    }

    let untouchedElite = false;
    if (e.isElite) {
      this.runElites++;
      untouchedElite = !this.eliteEncounterDamaged;
      this.elitePresent = this.enemies.some((o) => o.isElite);
    }

    this.callbacks.onEventProgress({
      type: 'enemy_killed',
      isElite: e.isElite,
      untouchedElite,
      isBoss,
      score: scoreGained,
    });

    if (isBoss) {
      this.bossDefeatedInRun = true;
      this.bossesDefeatedInRun++;
      this.currentRoom.cleared = true;
      const roomKey = `${this.floorNumber}:${this.currentRoom.id}`;
      if (!this.scoredRoomKeys.has(roomKey)) {
        this.scoredRoomKeys.add(roomKey);
        this.totalRoomsClearedAllFloors++;
      }
      this.enemies = [];
      this.projectiles = [];
      this.bossVictorySeq = 1.55;
      audio.playBossVictory();
      this.spawnFloatingText(e.x, e.y - 30, 'Warden Vanquished', '#fde047', 1.55);
      this.bossShockwaves.push({ x: e.x, y: e.y, r: 20, maxR: 420, life: 0.75, maxLife: 0.75, color: '#fbbf24' });
    }
  }

  private damagePlayer(rawAmount: number, sourceLabel?: string): void {
    const p = this.player;
    if (this.bossVictorySeq > 0) return;

    if (p.invulnTimer > 0) {
      // Count clean skillful attack dodges during roll window! (anti-farm cooldown + active enemies required)
      if (!this.isTutorial && p.dodgeTimer > 0 && this.enemies.length > 0 && this.dodgeScoreCooldown <= 0) {
        this.dodgeScoreCooldown = 0.65;
        this.runDodgedAttacks++;
        const pts = this.addScore(SCORE_CONFIG.skillfulDodge, 'DODGE!', p.x, p.y - 40, false);
        this.callbacks.onEventProgress({ type: 'attack_dodged', score: pts });
      }
      return;
    }

    const armorFactor = 100 / (100 + p.defense * 3.8);
    const bloodMod = this.currentRoom.modifier === 'blood_mist' ? 1.18 : 1.0;
    const dmg = Math.max(1, Math.round(rawAmount * armorFactor * bloodMod));

    // Keep player safe during tutorial
    if (this.isTutorial) {
      p.hp = Math.max(Math.round(p.maxHp * 0.4), p.hp - Math.min(dmg, 6));
      p.hitFlash = 0.16;
      p.invulnTimer = 0.55;
      return;
    }

    p.hp = Math.max(0, p.hp - dmg);
    p.hitFlash = 0.2;
    p.invulnTimer = 0.42;
    if (this.elitePresent) this.eliteEncounterDamaged = true;
    if (p.hp < p.maxHp * 0.25) this.runLowHpReached = true;

    audio.playPlayerHurt();
    this.shake(0.18, 6.2);
    this.spawnBurst(p.x, p.y, '#ff5c72', 12, 170);
    this.spawnFloatingText(p.x, p.y - 28, sourceLabel ? `-${dmg}` : `-${dmg}`, '#ff5c72', 1.15);

    if (p.hp <= 0) {
      this.finishRun(false);
    }
  }

  private updateHazards(dt: number): void {
    for (const h of this.currentRoom.hazards) {
      const cyclePos = ((this.roomTime + h.phaseOffset) % h.cycle) / h.cycle;
      h.active = cyclePos > 0.62 && cyclePos < 0.88;
      if (h.active) {
        const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if (d < h.r + this.player.r * 0.45) {
          this.damagePlayer(h.damage, 'Trap');
        }
      }
    }
    void dt;
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (const e of [...this.enemies]) {
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.cooldown > 0) e.cooldown -= dt;

      // Burn DoT from Cinder Heart
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.5;
          this.damageEnemy(e, Math.max(5, Math.round(p.damage * 0.28)), false, 0, 0, true);
          this.spawnParticle(e.x, e.y - 10, (Math.random() - 0.5) * 40, -50, 5, '#ff8a4c', 0.3);
          if (e.hp <= 0) continue;
        }
      }

      // Decay knockback velocity smoothly
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      const angToPlayer = Math.atan2(dy, dx);

      if (e.kind === 'boss') {
        this.updateBoss(e, dt, dist, angToPlayer);
      } else if (e.kind === 'skeleton') {
        this.updateSkeleton(e, dt, dist, angToPlayer);
      } else if (e.kind === 'cultist') {
        this.updateCultist(e, dt, dist, angToPlayer);
      } else {
        this.updateHound(e, dt, dist, angToPlayer);
      }

      this.moveCircleWithCollisions(e, e.vx * dt, e.vy * dt);
    }

    // Soft enemy separation so hordes stay readable
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.r + b.r + 4;
        if (d > 0.01 && d < minD) {
          const push = (minD - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  private updateSkeleton(e: Enemy, dt: number, dist: number, ang: number): void {
    const p = this.player;
    if (e.state === 'chase') {
      e.facing = ang;
      if (dist > 64) {
        e.vx += Math.cos(ang) * e.speed * dt * 8.5;
        e.vy += Math.sin(ang) * e.speed * dt * 8.5;
      } else if (e.cooldown <= 0) {
        e.state = 'windup';
        e.stateTimer = 0.56;
        e.attackAngle = ang;
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      this.telegraphs.push({
        kind: 'cone',
        x: e.x,
        y: e.y,
        angle: e.attackAngle,
        radius: 82,
        length: 0,
        width: 0,
        spread: Math.PI * 0.65,
        progress: 1 - Math.max(0, e.stateTimer / 0.56),
        color: '#e04658',
      });
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.55;
        e.cooldown = 1.0;
        this.slashArcs.push({
          x: e.x,
          y: e.y,
          angle: e.attackAngle,
          radius: 82,
          spread: Math.PI * 0.65,
          life: 0.18,
          maxLife: 0.18,
          crit: false,
          color: '#e04658',
        });
        if (dist <= 86 + p.r) {
          const hitAng = Math.atan2(p.y - e.y, p.x - e.x);
          if (Math.abs(normalizeAngle(hitAng - e.attackAngle)) <= Math.PI * 0.42) {
            this.damagePlayer(e.damage);
          }
        }
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
    }
  }

  private updateCultist(e: Enemy, dt: number, dist: number, ang: number): void {
    if (e.state === 'chase') {
      e.facing = ang;
      // Maintain ranged kite distance
      if (dist < 220) {
        e.vx -= Math.cos(ang) * e.speed * dt * 8.0;
        e.vy -= Math.sin(ang) * e.speed * dt * 8.0;
      } else if (dist > 390) {
        e.vx += Math.cos(ang) * e.speed * dt * 7.5;
        e.vy += Math.sin(ang) * e.speed * dt * 7.5;
      } else {
        // Gentle strafe
        e.vx += Math.cos(ang + Math.PI / 2) * e.speed * 0.45 * dt * 6;
        e.vy += Math.sin(ang + Math.PI / 2) * e.speed * 0.45 * dt * 6;
      }
      if (e.cooldown <= 0 && dist < 520) {
        e.state = 'windup';
        e.stateTimer = 0.68;
        e.attackAngle = ang;
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.facing = ang;
      e.attackAngle = ang;
      if (e.stateTimer <= 0) {
        const shots = e.isElite ? [-0.2, 0, 0.2] : [0];
        for (const offset of shots) {
          const a = e.attackAngle + offset;
          this.projectiles.push({
            x: e.x + Math.cos(a) * 20,
            y: e.y + Math.sin(a) * 20,
            vx: Math.cos(a) * (e.isElite ? 340 : 295),
            vy: Math.sin(a) * (e.isElite ? 340 : 295),
            r: 8,
            damage: e.damage,
            fromPlayer: false,
            color: e.isElite ? '#d4a656' : '#9d5cff',
            life: 2.8,
            penetrationLeft: 0,
            hitIds: new Set(),
          });
        }
        e.state = 'recover';
        e.stateTimer = 0.48;
        e.cooldown = e.isElite ? 1.85 : 2.15;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
    }
  }

  private updateHound(e: Enemy, dt: number, dist: number, ang: number): void {
    const p = this.player;
    if (e.state === 'chase') {
      e.facing = ang;
      if (dist > 190) {
        e.vx += Math.cos(ang) * e.speed * dt * 8.5;
        e.vy += Math.sin(ang) * e.speed * dt * 8.5;
      } else if (e.cooldown <= 0) {
        e.state = 'windup';
        e.stateTimer = 0.58;
        e.attackAngle = ang;
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      this.telegraphs.push({
        kind: 'line',
        x: e.x,
        y: e.y,
        angle: e.attackAngle,
        radius: 0,
        length: 250,
        width: e.r * 1.9,
        spread: 0,
        progress: 1 - Math.max(0, e.stateTimer / 0.58),
        color: '#e04658',
      });
      if (e.stateTimer <= 0) {
        e.state = 'dash';
        e.stateTimer = 0.34;
        e.vx = Math.cos(e.attackAngle) * 510;
        e.vy = Math.sin(e.attackAngle) * 510;
      }
    } else if (e.state === 'dash') {
      e.stateTimer -= dt;
      e.vx = Math.cos(e.attackAngle) * 510;
      e.vy = Math.sin(e.attackAngle) * 510;
      if (Math.random() < 0.6) {
        this.spawnParticle(e.x, e.y, 0, 0, 7, '#6b2ec9', 0.25);
      }
      if (dist < e.r + p.r + 6) {
        this.damagePlayer(e.damage);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.72;
        e.cooldown = 1.6;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
    }
  }

  private updateBoss(e: Enemy, dt: number, dist: number, ang: number): void {
    const p = this.player;
    if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
      e.bossPhase = 2;
      e.speed = 136;
      this.spawnBurst(e.x, e.y, '#e04658', 36, 260);
      this.spawnFloatingText(e.x, e.y - 68, 'Phase II — Enraged', '#e04658', 1.4);
      this.bossShockwaves.push({ x: e.x, y: e.y, r: 30, maxR: 280, life: 0.45, maxLife: 0.45, color: '#e04658' });
      this.shake(0.32, 9);
      audio.playBossTelegraph();
    }

    if (e.state === 'chase') {
      e.facing = ang;
      e.vx += Math.cos(ang) * e.speed * dt * 6;
      e.vy += Math.sin(ang) * e.speed * dt * 6;
      if (e.cooldown <= 0) {
        e.state = 'windup';
        // Rotate between 3 clear telegraphed boss attack patterns
        const pattern = e.bossPattern % 3;
        e.bossPattern++;
        if (pattern === 0) {
          // Pattern 1: Rift Cleave (cone slam)
          e.stateTimer = e.bossPhase === 2 ? 0.75 : 0.92;
          e.attackAngle = ang;
          e.targetX = 0; // flag pattern
        } else if (pattern === 1) {
          // Pattern 2: Abyssal Volley (radial orbs with readable gaps)
          e.stateTimer = e.bossPhase === 2 ? 0.72 : 0.85;
          e.attackAngle = ang;
          e.targetX = 1;
        } else {
          // Pattern 3: Cataclysm Shockwave (delayed ground ring on player position)
          e.stateTimer = e.bossPhase === 2 ? 0.85 : 1.05;
          e.targetX = p.x;
          e.targetY = p.y;
          e.attackAngle = 2; // special sentinel
        }
        audio.playBossTelegraph();
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      const pattern = e.attackAngle === 2 ? 2 : Math.round(e.targetX);
      if (pattern === 0) {
        const dur = e.bossPhase === 2 ? 0.75 : 0.92;
        this.telegraphs.push({
          kind: 'cone',
          x: e.x,
          y: e.y,
          angle: e.attackAngle,
          radius: 175,
          length: 0,
          width: 0,
          spread: Math.PI * 0.75,
          progress: 1 - Math.max(0, e.stateTimer / dur),
          color: '#e04658',
        });
      } else if (pattern === 1) {
        const dur = e.bossPhase === 2 ? 0.72 : 0.85;
        this.telegraphs.push({
          kind: 'ring',
          x: e.x,
          y: e.y,
          angle: 0,
          radius: 95,
          length: 0,
          width: 0,
          spread: 0,
          progress: 1 - Math.max(0, e.stateTimer / dur),
          color: '#9d5cff',
        });
      } else {
        const dur = e.bossPhase === 2 ? 0.85 : 1.05;
        this.telegraphs.push({
          kind: 'ring',
          x: e.targetX,
          y: e.targetY,
          angle: 0,
          radius: e.bossPhase === 2 ? 128 : 112,
          length: 0,
          width: 0,
          spread: 0,
          progress: 1 - Math.max(0, e.stateTimer / dur),
          color: '#ff6b4a',
        });
      }

      if (e.stateTimer <= 0) {
        if (pattern === 0) {
          this.slashArcs.push({
            x: e.x,
            y: e.y,
            angle: e.attackAngle,
            radius: 175,
            spread: Math.PI * 0.75,
            life: 0.25,
            maxLife: 0.25,
            crit: true,
            isBoss: true,
            color: '#e04658',
          });
          this.shake(0.22, 8);
          if (dist <= 178 + p.r) {
            const hitAng = Math.atan2(p.y - e.y, p.x - e.x);
            if (Math.abs(normalizeAngle(hitAng - e.attackAngle)) <= Math.PI * 0.44) {
              this.damagePlayer(e.damage + 4);
            }
          }
        } else if (pattern === 1) {
          const count = e.bossPhase === 2 ? 12 : 9;
          const startAng = Math.atan2(p.y - e.y, p.x - e.x);
          for (let i = 0; i < count; i++) {
            const a = startAng + (i / count) * Math.PI * 2;
            this.projectiles.push({
              x: e.x + Math.cos(a) * 32,
              y: e.y + Math.sin(a) * 32,
              vx: Math.cos(a) * (e.bossPhase === 2 ? 290 : 250),
              vy: Math.sin(a) * (e.bossPhase === 2 ? 290 : 250),
              r: 10,
              damage: Math.round(e.damage * 0.85),
              fromPlayer: false,
              color: i % 2 === 0 ? '#9d5cff' : '#e04658',
              life: 3.4,
              penetrationLeft: 0,
              hitIds: new Set(),
            });
          }
          this.shake(0.16, 5);
        } else {
          const rad = e.bossPhase === 2 ? 128 : 112;
          this.bossShockwaves.push({ x: e.targetX, y: e.targetY, r: 16, maxR: rad, life: 0.42, maxLife: 0.42, color: '#ff6b4a' });
          this.spawnBurst(e.targetX, e.targetY, '#ff6b4a', 26, 220);
          this.shake(0.28, 10);
          if (Math.hypot(p.x - e.targetX, p.y - e.targetY) <= rad + p.r * 0.4) {
            this.damagePlayer(e.damage + 6);
          }
        }
        e.state = 'recover';
        e.stateTimer = e.bossPhase === 2 ? 0.9 : 1.15;
        e.cooldown = e.bossPhase === 2 ? 1.05 : 1.45;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (
        pr.life <= 0 ||
        pr.x < WALL_THICKNESS ||
        pr.x > WORLD_WIDTH - WALL_THICKNESS ||
        pr.y < WALL_THICKNESS ||
        pr.y > WORLD_HEIGHT - WALL_THICKNESS ||
        this.pointInObstacles(pr.x, pr.y, pr.r * 0.6)
      ) {
        this.spawnBurst(pr.x, pr.y, pr.color, 4, 80);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let removed = false;
        for (const e of [...this.enemies]) {
          if (pr.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.r + pr.r) {
            pr.hitIds.add(e.id);
            this.damageEnemy(e, pr.damage, Boolean(pr.isCrit), pr.vx * 0.14, pr.vy * 0.14);
            if (pr.penetrationLeft <= 0) {
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
            pr.penetrationLeft--;
          }
        }
        if (removed) continue;
      } else {
        if (Math.hypot(p.x - pr.x, p.y - pr.y) <= p.r + pr.r - 2) {
          this.damagePlayer(pr.damage);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateVoidZones(dt: number): void {
    for (let i = this.voidZones.length - 1; i >= 0; i--) {
      const z = this.voidZones[i];
      z.life -= dt;
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.42;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) {
            this.damageEnemy(e, z.damage, false, 0, 0, true);
          }
        }
      }
      if (z.life <= 0) this.voidZones.splice(i, 1);
    }
  }

  private spawnLoot(x: number, y: number, kind: LootPickup['kind'], value: number): void {
    const ang = Math.random() * Math.PI * 2;
    const spd = 65 + Math.random() * 90;
    this.loot.push({
      id: this.nextEntityId++,
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      kind,
      value,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  private updateLoot(dt: number): void {
    const p = this.player;
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const item = this.loot[i];
      item.bobOffset += dt * 4;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.vx *= Math.pow(0.05, dt);
      item.vy *= Math.pow(0.05, dt);

      // Keep loot inside walls
      item.x = Math.max(WALL_THICKNESS + 20, Math.min(WORLD_WIDTH - WALL_THICKNESS - 20, item.x));
      item.y = Math.max(WALL_THICKNESS + 20, Math.min(WORLD_HEIGHT - WALL_THICKNESS - 20, item.y));

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const d = Math.hypot(dx, dy);

      if (item.kind === 'chest') {
        if (d < p.r + 34) {
          audio.playCoin();
          this.spawnBurst(item.x, item.y, '#fbbf24', 20, 170);
          const goldMult = (this.hasRelic('greed_sigil') ? 1.65 : 1) * computeEffectiveBaseStats(this.saveProvider()).goldMultiplier;
          const totalCoins = Math.round(32 * goldMult);
          for (let c = 0; c < 4; c++) this.spawnLoot(item.x, item.y, 'coin', Math.round(totalCoins / 4));
          for (let x = 0; x < 3; x++) this.spawnLoot(item.x, item.y, 'xp', 20);
          // Mark chest opened on room node so revisiting doesn't duplicate it
          const roomChest = this.currentRoom.chests.find((c) => Math.hypot(c.x - item.x, c.y - item.y) < 12);
          if (roomChest) roomChest.opened = true;
          if (!this.openedChestRoomIds.has(this.currentRoom.id)) {
            this.openedChestRoomIds.add(this.currentRoom.id);
            this.addScore(SCORE_CONFIG.chestOpened, 'TREASURE', item.x, item.y - 28, false);
          }
          this.loot.splice(i, 1);
        }
        continue;
      }

      if (d < p.pickupRange) {
        const pull = 360 * (1 - d / (p.pickupRange + 20));
        item.x += (dx / Math.max(1, d)) * pull * dt;
        item.y += (dy / Math.max(1, d)) * pull * dt;
      }

      if (d < p.r + 18) {
        if (item.kind === 'xp') {
          this.gainXp(item.value);
          audio.playXp();
        } else if (item.kind === 'coin') {
          p.coins += item.value;
          audio.playCoin();
          if (!this.isTutorial) {
            const pts = this.addScore(item.value * SCORE_CONFIG.coinPickup);
            this.callbacks.onEventProgress({ type: 'coin_collected', amount: item.value, score: pts });
          }
        } else if (item.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + item.value);
          this.spawnFloatingText(p.x, p.y - 30, `+${item.value}`, '#34d399', 1.05);
          audio.playXp();
        }
        this.loot.splice(i, 1);
      }
    }
  }

  private gainXp(amount: number): void {
    const p = this.player;
    p.xp += amount;
    while (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level++;
      p.xpToNext = Math.round(p.xpToNext * 1.28 + 20);
      audio.playLevelUp();
      this.spawnBurst(p.x, p.y, '#fbbf24', 24, 210);
      this.spawnFloatingText(p.x, p.y - 44, `Level ${p.level}`, '#fde047', 1.35);

      if (this.isTutorial) {
        if (this.tutorialStep === 'xp') {
          this.tutorialStep = 'upgrade';
          this.setPaused(true);
          this.callbacks.onLevelUp(rollUpgradeChoices(this.rng, this.activeUpgrades, 3));
        }
        return;
      }

      this.callbacks.onEventProgress({ type: 'level_reached', level: p.level });

      if (this.paused) {
        this.pendingLevelUps++;
      } else {
        this.setPaused(true);
        this.callbacks.onLevelUp(rollUpgradeChoices(this.rng, this.activeUpgrades, 3));
      }
    }
  }

  private checkRoomCompletionAndDoors(): void {
    // Mark cleared once all enemies defeated (idempotent via scoredRoomKeys)
    if (!this.isTutorial && !this.currentRoom.cleared && this.enemies.length === 0) {
      this.currentRoom.cleared = true;
      const roomKey = `${this.floorNumber}:${this.currentRoom.id}`;
      const roomsCleared = this.dungeon.rooms.filter((r) => r.cleared && r.type !== 'start').length;
      const isChallenge = this.currentRoom.type === 'elite' || this.currentRoom.modifier === 'volatile_rift';

      let roomScore = 0;
      if (!this.scoredRoomKeys.has(roomKey)) {
        this.scoredRoomKeys.add(roomKey);
        this.totalRoomsClearedAllFloors++;
        roomScore = this.addScore(
          SCORE_CONFIG.roomClear + (isChallenge ? SCORE_CONFIG.challengeEncounter : 0),
          isChallenge ? 'CHALLENGE CLEAR' : 'ROOM CLEAR',
          WORLD_WIDTH / 2,
          WORLD_HEIGHT / 2 - 60,
          false
        );
      }

      this.spawnBurst(this.player.x, this.player.y, '#fbbf24', 18, 160);
      this.callbacks.onEventProgress({
        type: 'room_cleared',
        roomsCleared,
        totalRoomsCleared: this.totalRoomsClearedAllFloors,
        kills: this.runKills,
        score: roomScore,
        isChallenge,
      });

      this.emitCheckpoint();

      // Elite rooms award a Cursed Relic choice!
      if (this.currentRoom.type === 'elite' && !this.currentRoom.relicDropped) {
        this.currentRoom.relicDropped = true;
        if (this.paused) {
          this.activeRelicPending = true;
        } else {
          this.setPaused(true);
          this.callbacks.onRelicSelect(rollRelicChoices(this.rng, this.activeRelics, 3));
          return;
        }
      }
    }

    // Check portal transitions only when cleared and cooldown elapsed
    if (!this.currentRoom.cleared || this.doorCooldown > 0) return;

    const p = this.player;
    const cx = WORLD_WIDTH / 2;
    const cy = WORLD_HEIGHT / 2;
    const doorHalf = DOOR_WIDTH / 2 - 6;

    const conns = this.currentRoom.connections;
    if (this.isTutorial && this.tutorialStep === 'portal') {
      if (conns.north !== undefined && Math.abs(p.x - cx) < doorHalf && p.y < WALL_THICKNESS + 28) {
        audio.playPortal();
        this.enterTutorialStep('complete');
      }
      return;
    }

    if (conns.north !== undefined && Math.abs(p.x - cx) < doorHalf && p.y < WALL_THICKNESS + 24) {
      audio.playPortal();
      this.loadRoom(conns.north, 'north');
    } else if (conns.south !== undefined && Math.abs(p.x - cx) < doorHalf && p.y > WORLD_HEIGHT - WALL_THICKNESS - 24) {
      audio.playPortal();
      this.loadRoom(conns.south, 'south');
    } else if (conns.west !== undefined && Math.abs(p.y - cy) < doorHalf && p.x < WALL_THICKNESS + 24) {
      audio.playPortal();
      this.loadRoom(conns.west, 'west');
    } else if (conns.east !== undefined && Math.abs(p.y - cy) < doorHalf && p.x > WORLD_WIDTH - WALL_THICKNESS - 24) {
      audio.playPortal();
      this.loadRoom(conns.east, 'east');
    }
  }

  private finishRun(won: boolean): void {
    this.runActive = false;
    this.paused = true;
    const roomsCleared = this.dungeon.rooms.filter((r) => r.cleared && r.type !== 'start').length;
    const totalRooms = this.dungeon.rooms.filter((r) => r.type !== 'start').length;
    const goldMult =
      (this.hasRelic('greed_sigil') ? 1.65 : 1.0) * computeEffectiveBaseStats(this.saveProvider()).goldMultiplier;

    const baseShards =
      this.totalRoomsClearedAllFloors * 6 +
      Math.floor(this.runKills * 0.8) +
      this.runElites * 10 +
      (won ? 45 : 0) +
      Math.floor(this.player.coins * 0.1);
    const shardsAwarded = Math.max(won ? 45 : 4, Math.round(baseShards * goldMult));

    const previousBestScore = this.saveProvider().stats.bestScore;
    const finalScore = Math.round(this.runScore);
    const isNewBestScore = finalScore > previousBestScore;

    this.callbacks.onEventProgress({
      type: 'run_finished',
      won,
      roomsCleared,
      totalRoomsCleared: this.totalRoomsClearedAllFloors,
      kills: this.runKills,
      level: this.player.level,
      elapsed: Math.round(this.elapsedSeconds),
      upgradesCount: this.upgradesCount,
      lowHpVictory: won && this.runLowHpReached,
      shardsAwarded,
      score: finalScore,
    });

    const summary: RunStatsSnapshot = {
      seed: this.dungeon.seed,
      floorNumber: this.floorNumber,
      roomsCleared,
      totalRooms,
      totalRoomsClearedAllFloors: this.totalRoomsClearedAllFloors,
      kills: this.runKills,
      elitesDefeated: this.runElites,
      bossesDefeatedInRun: this.bossesDefeatedInRun,
      level: this.player.level,
      coins: this.player.coins,
      shardsEarned: shardsAwarded,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      upgradesCount: this.upgradesCount,
      relics: [...this.activeRelics],
      lowHpReached: this.runLowHpReached,
      dodgedAttacks: this.runDodgedAttacks,
      bossDefeated: won,
      newAchievements: [...this.newAchievementsBuffer],
      score: finalScore,
      previousBestScore,
      isNewBestScore,
      comboPeak: Number(this.comboPeak.toFixed(1)),
      storyFragmentsFound: [...this.runStoryFragments],
    };

    if (won) {
      this.callbacks.onBossVictory(summary);
    } else {
      this.callbacks.onDefeat(summary);
    }
  }

  private moveCircleWithCollisions(ent: { x: number; y: number; r: number }, dx: number, dy: number): void {
    ent.x += dx;
    ent.y += dy;

    // Clamp to room walls
    ent.x = Math.max(WALL_THICKNESS + ent.r, Math.min(WORLD_WIDTH - WALL_THICKNESS - ent.r, ent.x));
    ent.y = Math.max(WALL_THICKNESS + ent.r, Math.min(WORLD_HEIGHT - WALL_THICKNESS - ent.r, ent.y));

    // Resolve obstacle collisions
    for (const ob of this.currentRoom.obstacles) {
      const closestX = Math.max(ob.x, Math.min(ent.x, ob.x + ob.w));
      const closestY = Math.max(ob.y, Math.min(ent.y, ob.y + ob.h));
      const distX = ent.x - closestX;
      const distY = ent.y - closestY;
      const distSq = distX * distX + distY * distY;
      if (distSq < ent.r * ent.r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const push = ent.r - dist;
          ent.x += (distX / dist) * push;
          ent.y += (distY / dist) * push;
        } else {
          ent.y = ob.y - ent.r;
        }
      }
    }
  }

  private pointInObstacles(x: number, y: number, r: number): boolean {
    for (const ob of this.currentRoom.obstacles) {
      if (x + r > ob.x && x - r < ob.x + ob.w && y + r > ob.y && y - r < ob.y + ob.h) {
        return true;
      }
    }
    return false;
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(pt.drag, dt * 60);
      pt.vy *= Math.pow(pt.drag, dt * 60);
      pt.life -= dt;
      if (pt.life <= 0) pt.active = false;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateVfx(dt: number): void {
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
    }
    for (let i = this.bossShockwaves.length - 1; i >= 0; i--) {
      const sw = this.bossShockwaves[i];
      sw.life -= dt;
      sw.r = Math.max(0, sw.maxR * (1 - Math.max(0, sw.life / Math.max(0.01, sw.maxLife))));
      if (sw.life <= 0) this.bossShockwaves.splice(i, 1);
    }
  }

  private spawnParticle(x: number, y: number, vx: number, vy: number, size: number, color: string, life: number): void {
    for (const pt of this.particles) {
      if (!pt.active) {
        pt.active = true;
        pt.x = x;
        pt.y = y;
        pt.vx = vx;
        pt.vy = vy;
        pt.size = size;
        pt.color = color;
        pt.life = life;
        pt.maxLife = life;
        pt.drag = 0.92;
        return;
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = maxSpeed * (0.3 + Math.random() * 0.7);
      this.spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, 2.5 + Math.random() * 3.8, color, 0.28 + Math.random() * 0.3);
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -54,
      text,
      color,
      life: 0.78,
      maxLife: 0.78,
      scale,
    });
  }

  private buildJaggedLine(x1: number, y1: number, x2: number, y2: number): Array<{ x: number; y: number }> {
    const pts = [{ x: x1, y: y1 }];
    const segments = 5;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 28,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 28,
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  private shake(duration: number, mag: number): void {
    if (!this.saveProvider().settings.screenShake) return;
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private buildTutorialSnapshot(): TutorialSnapshot | null {
    if (!this.isTutorial) return null;
    const scheme = this.getSettings().controlScheme;
    const steps: Record<TutorialStepId, { idx: number; title: string; instruction: string; subHint: string }> = {
      welcome: {
        idx: 1,
        title: 'Welcome, Rift Hunter',
        instruction: 'Explore the living Rift, defeat its guardians, grow stronger, and uncover the secrets of the shattered Heart.',
        subHint: `Active controls: ${scheme === 'easy' ? 'Easy Mode (Auto-Attack)' : 'Manual Combat (Attack Button)'}`,
      },
      move: {
        idx: 2,
        title: 'Move Your Hero',
        instruction: 'Walk into the glowing golden ring ahead.',
        subHint: scheme === 'easy' ? 'Drag the left stick or use WASD / Arrow keys.' : 'Use the left joystick or WASD / Arrow keys.',
      },
      combat: {
        idx: 3,
        title: 'Defeat the Training Foe',
        instruction:
          scheme === 'easy'
            ? 'Move close — your Hunter attacks automatically!'
            : 'Press the Attack button (or Click / J) to defeat the foe!',
        subHint: 'Watch for bright yellow critical hits and knockback.',
      },
      dodge: {
        idx: 4,
        title: 'Dodge Incoming Danger',
        instruction: 'Press Dodge (Space) while the warning ring fills!',
        subHint: 'Dodging grants brief invulnerability against attacks.',
      },
      xp: {
        idx: 5,
        title: 'Collect XP & Level Up',
        instruction: 'Grab the glowing blue crystal shards to reach Level 2.',
        subHint: 'Every level lets you choose a powerful run upgrade.',
      },
      upgrade: {
        idx: 6,
        title: 'Choose an Upgrade',
        instruction: 'Pick one of the three upgrades to power up your build.',
        subHint: 'Different combinations change every descent!',
      },
      portal: {
        idx: 7,
        title: 'Advance to the Next Room',
        instruction: 'Walk through the glowing North Rift Portal.',
        subHint: 'Portals unlock automatically once a chamber is cleared.',
      },
      complete: {
        idx: 8,
        title: 'Ready for the Endless Rift',
        instruction:
          'Every run rebuilds new rooms, raises your score, and unlocks permanent upgrades and story clues—even when you fall!',
        subHint: 'You can replay this tutorial anytime inside Settings.',
      },
    };
    const meta = steps[this.tutorialStep];
    return {
      step: this.tutorialStep,
      stepIndex: meta.idx,
      totalSteps: 8,
      title: meta.title,
      instruction: meta.instruction,
      subHint: meta.subHint,
      isReplay: this.tutorialIsReplay,
      scheme,
      modalOpen: this.tutorialModalOpen,
    };
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss') || null;
    const bossInfo: BossHudInfo | null = boss
      ? {
          name: 'Malakor',
          subtitle: boss.bossPhase === 2 ? 'The Rift Warden · Enraged' : 'The Rift Warden',
          hp: Math.max(0, Math.round(boss.hp)),
          maxHp: boss.maxHp,
          phase: boss.bossPhase,
        }
      : null;

    let tutorialHint: string | null = null;
    if (!this.isTutorial && this.saveProvider().settings.showTutorial && this.currentRoom.type === 'start') {
      const scheme = this.getSettings().controlScheme;
      if (!this.tutorialMoved) {
        tutorialHint = scheme === 'easy' ? 'Drag thumbstick or WASD to move' : 'Use left stick or WASD to move';
      } else if (!this.tutorialDodged) {
        tutorialHint = 'Press Dodge (Space) for brief invulnerability';
      } else {
        tutorialHint = 'Walk into a glowing doorway to enter the rift';
      }
    } else if (
      !this.isTutorial &&
      this.saveProvider().settings.showTutorial &&
      this.currentRoom.depth === 1 &&
      !this.tutorialAttacked &&
      !this.currentRoom.cleared
    ) {
      tutorialHint =
        this.getSettings().controlScheme === 'easy'
          ? 'Close distance — your hunter strikes automatically'
          : 'Press Attack or Click to strike nearby foes';
    }

    const portalPrompt =
      !this.isTutorial && this.currentRoom.cleared && !this.bossDefeatedInRun
        ? 'Portals open — step through a glowing archway'
        : null;

    const minimap = this.dungeon.rooms.map((r) => ({
      id: r.id,
      gx: r.gx,
      gy: r.gy,
      type: r.type,
      visited: r.visited,
      cleared: r.cleared,
      current: r.id === this.currentRoom.id,
      connections: r.connections,
    }));

    const p = this.player;
    this.callbacks.onHudUpdate({
      player: {
        hp: Math.max(0, Math.round(p.hp)),
        maxHp: Math.round(p.maxHp),
        xp: Math.round(p.xp),
        xpToNext: Math.round(p.xpToNext),
        level: p.level,
        coins: p.coins,
        damage: Math.round(p.damage),
        attackSpeed: Number(p.attackSpeed.toFixed(2)),
        critChance: Math.round(p.critChance * 100),
        critMultiplier: Math.round(p.critMultiplier * 100),
        moveSpeed: Math.round(p.moveSpeed),
        defense: Math.round(p.defense),
        pickupRange: Math.round(p.pickupRange),
        lifeSteal: Math.round(p.lifeSteal * 100),
        penetration: p.penetration,
        eliteBonus: Math.round(p.eliteBonus * 100),
        dodgeCooldown: Math.max(0, p.dodgeCooldown),
        dodgeCooldownMax: p.dodgeCooldownMax,
        abilityCooldown: Math.max(0, p.abilityCooldown),
        abilityCooldownMax: p.abilityCooldownMax,
        abilityReady: p.abilityCooldown <= 0,
        dodgeReady: p.dodgeCooldown <= 0,
      },
      roomName: this.currentRoom.name,
      roomType: this.currentRoom.type,
      roomModifier: ROOM_MODIFIERS[this.currentRoom.modifier],
      roomCleared: this.currentRoom.cleared,
      enemiesRemaining: this.enemies.length,
      seed: this.dungeon.seed,
      floorNumber: this.floorNumber,
      roomsCleared: this.dungeon.rooms.filter((r) => r.cleared && r.type !== 'start').length,
      totalRooms: this.dungeon.rooms.filter((r) => r.type !== 'start').length,
      totalRoomsClearedAllFloors: this.totalRoomsClearedAllFloors,
      runKills: this.runKills,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      score: Math.round(this.runScore),
      bestScore: Math.max(this.saveProvider().stats.bestScore, Math.round(this.runScore)),
      combo: Number(this.getComboMultiplier().toFixed(1)),
      comboTimerRatio: this.comboTimer > 0 ? Math.min(1, this.comboTimer / SCORE_CONFIG.comboWindowSeconds) : 0,
      activeRelics: [...this.activeRelics],
      activeUpgrades: { ...this.activeUpgrades },
      boss: bossInfo,
      eliteActive: this.elitePresent,
      activeGuardianName: this.activeGuardianName,
      tutorialHint,
      isTutorial: this.isTutorial,
      tutorial: this.buildTutorialSnapshot(),
      minimap,
      portalPrompt,
    });
  }

  // ===================== CARTOON FANTASY RENDERING =====================

  private getRoomBiome(room: RoomNode): 'forest' | 'crystal' | 'temple' | 'mushroom' | 'sky_rune' | 'treasure' | 'boss' {
    if (room.type === 'boss') return 'boss';
    if (room.type === 'treasure') return 'treasure';
    if (room.type === 'elite') return 'sky_rune';
    if (room.type === 'start') return 'forest';
    const biomes: Array<'forest' | 'crystal' | 'temple' | 'mushroom'> = ['forest', 'crystal', 'temple', 'mushroom'];
    return biomes[(room.id + this.dungeon.seed) % biomes.length];
  }

  private getBiomePalette(biome: ReturnType<GameEngine['getRoomBiome']>) {
    switch (biome) {
      case 'forest':
        return {
          backdrop: '#122c2a',
          grout: '#29574a',
          tileA: '#43846b',
          tileB: '#3a755f',
          tileHi: 'rgba(220, 255, 224, 0.14)',
          wallOuter: '#1c4239',
          wallTop: '#2e6b58',
          wallTrim: '#fbbf24',
          pillarBase: '#456f64',
          pillarTop: '#639b87',
          pillarSide: '#2c4d44',
          brazierFlame: '#fbbf24',
          brazierGlow: 'rgba(251, 191, 36, 0.25)',
          rune: 'rgba(134, 239, 172, 0.34)',
        };
      case 'crystal':
        return {
          backdrop: '#10213d',
          grout: '#203b66',
          tileA: '#335d96',
          tileB: '#2b5185',
          tileHi: 'rgba(186, 230, 253, 0.18)',
          wallOuter: '#172c50',
          wallTop: '#294c82',
          wallTrim: '#38bdf8',
          pillarBase: '#315482',
          pillarTop: '#5b8cc7',
          pillarSide: '#1c3357',
          brazierFlame: '#38bdf8',
          brazierGlow: 'rgba(56, 189, 248, 0.28)',
          rune: 'rgba(56, 189, 248, 0.36)',
        };
      case 'temple':
        return {
          backdrop: '#2e2230',
          grout: '#7a5a3a',
          tileA: '#ba905e',
          tileB: '#a67d4f',
          tileHi: 'rgba(255, 247, 214, 0.22)',
          wallOuter: '#5c4129',
          wallTop: '#8c6642',
          wallTrim: '#2dd4bf',
          pillarBase: '#9e7448',
          pillarTop: '#cfa36e',
          pillarSide: '#66482b',
          brazierFlame: '#fb923c',
          brazierGlow: 'rgba(251, 146, 60, 0.28)',
          rune: 'rgba(45, 212, 191, 0.38)',
        };
      case 'mushroom':
        return {
          backdrop: '#1b1d36',
          grout: '#2e335c',
          tileA: '#434b82',
          tileB: '#3a4273',
          tileHi: 'rgba(196, 214, 255, 0.16)',
          wallOuter: '#25294d',
          wallTop: '#3c437a',
          wallTrim: '#fb923c',
          pillarBase: '#4d5082',
          pillarTop: '#6c72ad',
          pillarSide: '#2c3054',
          brazierFlame: '#34d399',
          brazierGlow: 'rgba(52, 211, 153, 0.26)',
          rune: 'rgba(251, 146, 60, 0.32)',
        };
      case 'sky_rune':
        return {
          backdrop: '#1f1d45',
          grout: '#36326e',
          tileA: '#544e9e',
          tileB: '#49448c',
          tileHi: 'rgba(233, 213, 255, 0.2)',
          wallOuter: '#2d295c',
          wallTop: '#4c4694',
          wallTrim: '#fbbf24',
          pillarBase: '#5d57a8',
          pillarTop: '#8780d4',
          pillarSide: '#36326b',
          brazierFlame: '#fbbf24',
          brazierGlow: 'rgba(251, 191, 36, 0.3)',
          rune: 'rgba(251, 191, 36, 0.42)',
        };
      case 'treasure':
        return {
          backdrop: '#2b1c3b',
          grout: '#4f3566',
          tileA: '#704d8c',
          tileB: '#62427d',
          tileHi: 'rgba(254, 240, 138, 0.22)',
          wallOuter: '#3e2754',
          wallTop: '#684287',
          wallTrim: '#fde047',
          pillarBase: '#7c5399',
          pillarTop: '#b07bd4',
          pillarSide: '#4a2f5e',
          brazierFlame: '#fde047',
          brazierGlow: 'rgba(253, 224, 71, 0.32)',
          rune: 'rgba(253, 224, 71, 0.45)',
        };
      case 'boss':
        return {
          backdrop: '#23133b',
          grout: '#422469',
          tileA: '#5b348c',
          tileB: '#4f2c7a',
          tileHi: 'rgba(245, 208, 254, 0.18)',
          wallOuter: '#30184f',
          wallTop: '#522982',
          wallTrim: '#f472b6',
          pillarBase: '#623691',
          pillarTop: '#8c55c4',
          pillarSide: '#371d57',
          brazierFlame: '#f472b6',
          brazierGlow: 'rgba(244, 114, 182, 0.32)',
          rune: 'rgba(244, 114, 182, 0.42)',
        };
    }
  }

  private buildFloorPattern(_type: RoomNode['type']): void {
    const biome = this.getRoomBiome(this.currentRoom);
    if (this.floorPatternType === biome && this.floorPattern) return;
    this.floorPatternType = biome;

    const pal = this.getBiomePalette(biome);
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 96;
    const tctx = tile.getContext('2d');
    if (!tctx) return;

    tctx.fillStyle = pal.grout;
    tctx.fillRect(0, 0, 96, 96);

    const drawStone = (x: number, y: number, w: number, h: number, color: string) => {
      const r = 8;
      tctx.fillStyle = color;
      tctx.beginPath();
      tctx.roundRect(x, y, w, h, r);
      tctx.fill();

      // Soft cel-shaded top highlight lip
      tctx.fillStyle = pal.tileHi;
      tctx.beginPath();
      tctx.roundRect(x + 3, y + 3, w - 6, 8, 4);
      tctx.fill();

      // Subtle playful speckle / pebble detail
      tctx.fillStyle = 'rgba(20, 16, 36, 0.14)';
      tctx.beginPath();
      tctx.arc(x + w * 0.72, y + h * 0.68, 2.2, 0, Math.PI * 2);
      tctx.arc(x + w * 0.25, y + h * 0.78, 1.6, 0, Math.PI * 2);
      tctx.fill();
    };

    drawStone(3, 3, 42, 42, pal.tileA);
    drawStone(51, 51, 42, 42, pal.tileA);
    drawStone(51, 3, 42, 42, pal.tileB);
    drawStone(3, 51, 42, 42, pal.tileB);

    // Biome-specific playful tile inlay accents
    if (biome === 'forest') {
      tctx.fillStyle = '#4ade80';
      tctx.globalAlpha = 0.28;
      tctx.beginPath();
      tctx.arc(47, 47, 5, 0, Math.PI * 2);
      tctx.arc(44, 52, 3, 0, Math.PI * 2);
      tctx.fill();
      tctx.globalAlpha = 1;
    } else if (biome === 'temple') {
      tctx.strokeStyle = 'rgba(45, 212, 191, 0.28)';
      tctx.lineWidth = 2;
      tctx.strokeRect(13, 13, 22, 22);
    } else if (biome === 'crystal') {
      tctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
      tctx.beginPath();
      tctx.moveTo(48, 40);
      tctx.lineTo(54, 48);
      tctx.lineTo(48, 56);
      tctx.lineTo(42, 48);
      tctx.closePath();
      tctx.fill();
    }

    this.floorPattern = this.ctx.createPattern(tile, 'repeat');
  }

  private render(): void {
    const ctx = this.ctx;
    const width = this.canvas.width / this.dpr;
    const height = this.canvas.height / this.dpr;
    const biome = this.getRoomBiome(this.currentRoom);
    const pal = this.getBiomePalette(biome);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Vibrant biome-matched outer backdrop instead of harsh black
    ctx.fillStyle = pal.backdrop;
    ctx.fillRect(0, 0, width, height);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * 2 * this.shakeMag;
      sy = (Math.random() - 0.5) * 2 * this.shakeMag;
    }

    ctx.translate(this.viewOffsetX + sx, this.viewOffsetY + sy);
    ctx.scale(this.viewScale, this.viewScale);

    this.renderRoomFloorAndWalls(ctx, biome, pal);
    this.renderHazards(ctx);
    this.renderTutorialMarkers(ctx);
    this.renderTelegraphs(ctx);
    this.renderVoidZones(ctx);
    this.renderObstacles(ctx, pal);
    this.renderLoot(ctx);
    this.renderShockwaves(ctx);

    // Depth-sorted entities for readable 2.5D layering
    const renderList: Array<{ y: number; draw: () => void }> = [];
    renderList.push({ y: this.player.y, draw: () => this.renderPlayer(ctx) });
    for (const e of this.enemies) {
      renderList.push({ y: e.y, draw: () => this.renderEnemy(ctx, e) });
    }
    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) item.draw();

    this.renderSlashArcs(ctx);
    this.renderProjectiles(ctx);
    this.renderLightning(ctx);
    this.renderParticles(ctx);
    this.renderFloatingTexts(ctx);

    // Subtle soft atmospheric edge warmth (very light so colors stay bright)
    const vig = ctx.createRadialGradient(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_HEIGHT * 0.4,
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_WIDTH * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(14, 10, 30, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Ember haze modifier soft warm tint
    if (this.currentRoom.modifier === 'blood_mist') {
      ctx.fillStyle = 'rgba(255, 92, 114, 0.09)';
      ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, WORLD_WIDTH - WALL_THICKNESS * 2, WORLD_HEIGHT - WALL_THICKNESS * 2);
    }

    // Room transition soft violet-white flash
    if (this.transitionFlash > 0) {
      ctx.fillStyle = `rgba(38, 28, 72, ${this.transitionFlash * 1.35})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    ctx.restore();
  }

  private renderRoomFloorAndWalls(
    ctx: CanvasRenderingContext2D,
    biome: ReturnType<GameEngine['getRoomBiome']>,
    pal: ReturnType<GameEngine['getBiomePalette']>
  ): void {
    // Floor fill
    ctx.fillStyle = this.floorPattern || pal.tileA;
    ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, WORLD_WIDTH - WALL_THICKNESS * 2, WORLD_HEIGHT - WALL_THICKNESS * 2);

    // Center whimsical carved rune ring
    const cx = WORLD_WIDTH / 2;
    const cy = WORLD_HEIGHT / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = pal.rune;
    ctx.lineWidth = 4;
    const ringR = this.currentRoom.type === 'boss' ? 168 : 114;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR - 16, this.elapsedSeconds * 0.14, Math.PI * 2 + this.elapsedSeconds * 0.14);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cute diamond star accents on cardinal compass points
    ctx.fillStyle = pal.rune;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sx = Math.cos(a) * (ringR + 2);
      const sy = Math.sin(a) * (ringR + 2);
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft floating sunbeams / ambient sparkles depending on biome
    if (biome === 'forest' || biome === 'treasure' || biome === 'temple') {
      ctx.save();
      ctx.fillStyle = biome === 'treasure' ? 'rgba(253, 224, 71, 0.08)' : 'rgba(255, 251, 224, 0.07)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const bx = 220 + i * 380;
        ctx.moveTo(bx, WALL_THICKNESS);
        ctx.lineTo(bx + 120, WALL_THICKNESS);
        ctx.lineTo(bx - 30, WORLD_HEIGHT - WALL_THICKNESS);
        ctx.lineTo(bx - 150, WORLD_HEIGHT - WALL_THICKNESS);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Thick stylized cartoon stone walls with bevel + ink outline
    ctx.fillStyle = pal.wallOuter;
    ctx.fillRect(0, 0, WORLD_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, WORLD_HEIGHT - WALL_THICKNESS, WORLD_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, 0, WALL_THICKNESS, WORLD_HEIGHT);
    ctx.fillRect(WORLD_WIDTH - WALL_THICKNESS, 0, WALL_THICKNESS, WORLD_HEIGHT);

    // Rounded top cap brick blocks along walls
    ctx.fillStyle = pal.wallTop;
    const brickW = 92;
    for (let x = 16; x < WORLD_WIDTH - 24; x += brickW) {
      ctx.beginPath();
      ctx.roundRect(x, 8, brickW - 10, WALL_THICKNESS - 18, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(x, WORLD_HEIGHT - WALL_THICKNESS + 10, brickW - 10, WALL_THICKNESS - 18, 8);
      ctx.fill();
    }
    for (let y = 16; y < WORLD_HEIGHT - 24; y += 84) {
      ctx.beginPath();
      ctx.roundRect(8, y, WALL_THICKNESS - 18, 74, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(WORLD_WIDTH - WALL_THICKNESS + 10, y, WALL_THICKNESS - 18, 74, 8);
      ctx.fill();
    }

    // Bold dark cartoon inner trim + colored accent lip
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 5;
    ctx.strokeRect(
      WALL_THICKNESS,
      WALL_THICKNESS,
      WORLD_WIDTH - WALL_THICKNESS * 2,
      WORLD_HEIGHT - WALL_THICKNESS * 2
    );
    ctx.strokeStyle = pal.wallTrim;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(
      WALL_THICKNESS - 4,
      WALL_THICKNESS - 4,
      WORLD_WIDTH - (WALL_THICKNESS - 4) * 2,
      WORLD_HEIGHT - (WALL_THICKNESS - 4) * 2
    );

    // Biome-specific decorative edge props (never blocking playfield!)
    this.renderBiomeProps(ctx, biome);

    // Cheerful cartoon wall lanterns/crystals casting soft color glow
    const pulse = 0.9 + Math.sin(this.elapsedSeconds * 5.2) * 0.1;
    const braziers = [
      { x: 240, y: WALL_THICKNESS - 10 },
      { x: WORLD_WIDTH - 240, y: WALL_THICKNESS - 10 },
      { x: 240, y: WORLD_HEIGHT - WALL_THICKNESS + 10 },
      { x: WORLD_WIDTH - 240, y: WORLD_HEIGHT - WALL_THICKNESS + 10 },
    ];
    for (const b of braziers) {
      const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 124 * pulse);
      g.addColorStop(0, pal.brazierGlow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 124 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Chunky lantern bracket
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.brazierFlame;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 6 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.arc(b.x - 1.5, b.y - 1.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Connected Doorways / Glowing Cartoon Rift Portals
    const open = this.currentRoom.cleared;
    const drawDoor = (dir: Direction, targetId: number) => {
      const target = this.dungeon.rooms[targetId];
      const isBossDoor = target?.type === 'boss';
      const isEliteDoor = target?.type === 'elite';
      const isTreasureDoor = target?.type === 'treasure';

      const color = !open
        ? '#ff5c72'
        : isBossDoor
          ? '#f43f5e'
          : isEliteDoor
            ? '#fbbf24'
            : isTreasureDoor
              ? '#fde047'
              : '#c084fc';

      ctx.save();
      let dx = cx;
      let dy = WALL_THICKNESS / 2;
      let rw = DOOR_WIDTH;
      let rh = WALL_THICKNESS;
      if (dir === 'south') {
        dy = WORLD_HEIGHT - WALL_THICKNESS / 2;
      } else if (dir === 'west') {
        dx = WALL_THICKNESS / 2;
        dy = cy;
        rw = WALL_THICKNESS;
        rh = DOOR_WIDTH;
      } else if (dir === 'east') {
        dx = WORLD_WIDTH - WALL_THICKNESS / 2;
        dy = cy;
        rw = WALL_THICKNESS;
        rh = DOOR_WIDTH;
      }

      if (open) {
        const pg = ctx.createRadialGradient(dx, dy, 10, dx, dy, 98);
        pg.addColorStop(0, `${color}aa`);
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(dx, dy, 98, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = open ? color : '#33203d';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(dx - rw / 2 + 2, dy - rh / 2 + 2, rw - 4, rh - 4, 12);
      ctx.fill();
      ctx.stroke();

      if (!open) {
        // Chunky cartoon gate bars
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          if (dir === 'north' || dir === 'south') {
            ctx.moveTo(dx + i * 22, dy - rh / 2 + 8);
            ctx.lineTo(dx + i * 22, dy + rh / 2 - 8);
          } else {
            ctx.moveTo(dx - rw / 2 + 8, dy + i * 22);
            ctx.lineTo(dx + rw / 2 - 8, dy + i * 22);
          }
          ctx.stroke();
        }
      } else {
        // Swirling inner sheen
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.roundRect(dx - rw / 2 + 12, dy - rh / 2 + 10, rw - 24, rh - 20, 8);
        ctx.fill();

        const label = isBossDoor ? 'BOSS' : isEliteDoor ? 'ELITE' : isTreasureDoor ? 'LOOT' : 'ENTER';
        ctx.font = '700 13px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#1b142c';
        ctx.strokeText(label, dx, dy);
        ctx.fillStyle = '#fffdf7';
        ctx.fillText(label, dx, dy);
      }
      ctx.restore();
    };

    const conns = this.currentRoom.connections;
    if (conns.north !== undefined) drawDoor('north', conns.north);
    if (conns.south !== undefined) drawDoor('south', conns.south);
    if (conns.west !== undefined) drawDoor('west', conns.west);
    if (conns.east !== undefined) drawDoor('east', conns.east);
  }

  private renderBiomeProps(
    ctx: CanvasRenderingContext2D,
    biome: ReturnType<GameEngine['getRoomBiome']>
  ): void {
    const corners = [
      { x: 96, y: 92 },
      { x: WORLD_WIDTH - 96, y: 92 },
      { x: 96, y: WORLD_HEIGHT - 92 },
      { x: WORLD_WIDTH - 96, y: WORLD_HEIGHT - 92 },
    ];
    const sway = Math.sin(this.elapsedSeconds * 2.2) * 2.5;

    for (let i = 0; i < corners.length; i++) {
      const c = corners[i];
      ctx.save();
      ctx.translate(c.x, c.y);

      if (biome === 'forest') {
        // Lush cartoon leafy bush cluster
        const drawLeaf = (lx: number, ly: number, lr: number, col: string) => {
          ctx.fillStyle = col;
          ctx.strokeStyle = '#1b142c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(lx + sway * 0.25, ly, lr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        };
        drawLeaf(-14, 6, 17, '#16a34a');
        drawLeaf(14, 6, 16, '#22c55e');
        drawLeaf(0, -6, 20, '#4ade80');
        // Tiny yellow flower bud
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(6, -6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (biome === 'crystal') {
        // Chunky glowing crystal cluster
        const drawCrystal = (x: number, y: number, w: number, h: number, rot: number, col: string) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.fillStyle = col;
          ctx.strokeStyle = '#1b142c';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(0, -h);
          ctx.lineTo(w, 0);
          ctx.lineTo(w * 0.5, h * 0.35);
          ctx.lineTo(-w * 0.5, h * 0.35);
          ctx.lineTo(-w, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.moveTo(-2, -h * 0.72);
          ctx.lineTo(w * 0.3, -h * 0.12);
          ctx.lineTo(-w * 0.2, -h * 0.05);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        };
        drawCrystal(-12, 6, 8, 22, -0.32, '#c084fc');
        drawCrystal(12, 8, 7, 19, 0.36, '#38bdf8');
        drawCrystal(0, 4, 10, 28, 0.04, '#2dd4bf');
      } else if (biome === 'mushroom') {
        // Cute spotted cartoon toadstools
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-7, 0, 14, 18, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = i % 2 === 0 ? '#fb7185' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -2 + sway * 0.15, 19, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.arc(-8, -9, 3.5, 0, Math.PI * 2);
        ctx.arc(7, -11, 4, 0, Math.PI * 2);
        ctx.arc(0, -5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (biome === 'treasure') {
        // Sparkling piles of cartoon gold coins
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(k * 10, Math.abs(k) * 5, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -4, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Floating rune crystal shard for temple / sky_rune / boss
        const floatY = Math.sin(this.elapsedSeconds * 3 + i) * 4;
        ctx.fillStyle = biome === 'boss' ? '#f472b6' : biome === 'temple' ? '#2dd4bf' : '#fbbf24';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(0, -18 + floatY);
        ctx.lineTo(11, floatY);
        ctx.lineTo(0, 16 + floatY);
        ctx.lineTo(-11, floatY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private renderObstacles(
    ctx: CanvasRenderingContext2D,
    pal: ReturnType<GameEngine['getBiomePalette']>
  ): void {
    for (const ob of this.currentRoom.obstacles) {
      // Soft comic ground shadow
      ctx.fillStyle = 'rgba(20, 16, 40, 0.34)';
      ctx.beginPath();
      ctx.roundRect(ob.x + 5, ob.y + 8, ob.w, ob.h, 12);
      ctx.fill();

      // Pillar / altar base face
      ctx.fillStyle = pal.pillarSide;
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 12);
      ctx.fill();
      ctx.stroke();

      // Elevated chunky cel-shaded top face
      ctx.fillStyle = pal.pillarTop;
      ctx.beginPath();
      ctx.roundRect(ob.x + 3, ob.y + 3, ob.w - 6, ob.h - 14, 9);
      ctx.fill();

      // Highlight stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      ctx.roundRect(ob.x + 7, ob.y + 6, ob.w - 14, 8, 4);
      ctx.fill();

      // Center gem/rune inlay on altars & pillars
      ctx.fillStyle = ob.kind === 'altar' ? '#fbbf24' : pal.wallTrim;
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ob.x + ob.w / 2, ob.y + ob.h / 2 - 4, ob.kind === 'altar' ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private renderHazards(ctx: CanvasRenderingContext2D): void {
    for (const h of this.currentRoom.hazards) {
      const cyclePos = ((this.roomTime + h.phaseOffset) % h.cycle) / h.cycle;
      const warning = cyclePos > 0.42 && cyclePos <= 0.62;

      ctx.save();
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      if (h.active) {
        ctx.fillStyle = h.kind === 'rift_vent' ? 'rgba(192, 132, 252, 0.65)' : 'rgba(255, 92, 114, 0.62)';
        ctx.strokeStyle = '#1b142c';
      } else if (warning) {
        ctx.fillStyle = h.kind === 'rift_vent' ? 'rgba(192, 132, 252, 0.28)' : 'rgba(255, 92, 114, 0.28)';
        ctx.strokeStyle = h.kind === 'rift_vent' ? '#c084fc' : '#ff5c72';
      } else {
        ctx.fillStyle = 'rgba(27, 20, 44, 0.42)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      }
      ctx.fill();
      ctx.lineWidth = warning || h.active ? 3 : 2;
      ctx.stroke();

      if (h.kind === 'spikes') {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const sx = h.x + Math.cos(a) * (h.r * 0.45);
          const sy = h.y + Math.sin(a) * (h.r * 0.45);
          ctx.fillStyle = h.active ? '#fffdf7' : '#94a3b8';
          ctx.strokeStyle = '#1b142c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, h.active ? 7 : 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private renderTutorialMarkers(ctx: CanvasRenderingContext2D): void {
    if (!this.isTutorial) return;

    if (this.tutorialStep === 'move') {
      const tx = this.tutorialTargetX;
      const ty = this.tutorialTargetY;
      const pulse = 1 + Math.sin(this.elapsedSeconds * 5) * 0.08;
      ctx.save();
      ctx.translate(tx, ty);

      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 52 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 44 * pulse, this.elapsedSeconds * 1.4, Math.PI * 2 + this.elapsedSeconds * 1.4);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bold downward chevron pointer
      const bob = Math.sin(this.elapsedSeconds * 6) * 6;
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -54 + bob);
      ctx.lineTo(14, -72 + bob);
      ctx.lineTo(-14, -72 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 16px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#1b142c';
      ctx.strokeText('MOVE HERE', 0, 0);
      ctx.fillStyle = '#fffdf7';
      ctx.fillText('MOVE HERE', 0, 0);
      ctx.restore();
    } else if (this.tutorialStep === 'dodge' && this.tutorialRingActive) {
      const progress = 1 - Math.max(0, this.tutorialRingTimer / Math.max(0.1, this.tutorialRingDur));
      ctx.save();
      ctx.translate(this.tutorialRingX, this.tutorialRingY);

      ctx.fillStyle = 'rgba(255, 92, 114, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, this.tutorialRingRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 92, 114, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, this.tutorialRingRadius * progress, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ff5c72';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, this.tutorialRingRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 17px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#1b142c';
      ctx.strokeText('DODGE NOW!', 0, -this.tutorialRingRadius - 18);
      ctx.fillStyle = '#ffe066';
      ctx.fillText('DODGE NOW!', 0, -this.tutorialRingRadius - 18);
      ctx.restore();
    } else if (this.tutorialStep === 'portal') {
      const bob = Math.sin(this.elapsedSeconds * 6) * 6;
      ctx.save();
      ctx.translate(WORLD_WIDTH / 2, WALL_THICKNESS + 52 + bob);
      ctx.fillStyle = '#c084fc';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 2);
      ctx.lineTo(-14, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 15px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1b142c';
      ctx.strokeText('STEP INSIDE', 0, 22);
      ctx.fillStyle = '#fffdf7';
      ctx.fillText('STEP INSIDE', 0, 22);
      ctx.restore();
    }
  }

  private renderTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const tg of this.telegraphs) {
      ctx.save();
      const bright = tg.color === '#e04658' ? '#ff5c72' : tg.color === '#9d5cff' ? '#c084fc' : '#fb923c';
      if (tg.kind === 'cone') {
        ctx.translate(tg.x, tg.y);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.radius, tg.angle - tg.spread / 2, tg.angle + tg.spread / 2);
        ctx.closePath();
        ctx.fillStyle = `${bright}30`;
        ctx.fill();
        ctx.strokeStyle = bright;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.radius * tg.progress, tg.angle - tg.spread / 2, tg.angle + tg.spread / 2);
        ctx.closePath();
        ctx.fillStyle = `${bright}58`;
        ctx.fill();
      } else if (tg.kind === 'line') {
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle);
        ctx.fillStyle = `${bright}2e`;
        ctx.fillRect(0, -tg.width / 2, tg.length, tg.width);
        ctx.fillStyle = `${bright}5c`;
        ctx.fillRect(0, -tg.width / 2, tg.length * tg.progress, tg.width);
        ctx.strokeStyle = bright;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(0, -tg.width / 2, tg.length, tg.width);
        ctx.setLineDash([]);
      } else if (tg.kind === 'ring') {
        ctx.beginPath();
        ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
        ctx.fillStyle = `${bright}2a`;
        ctx.fill();
        ctx.strokeStyle = bright;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([9, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(tg.x, tg.y, tg.radius * tg.progress, 0, Math.PI * 2);
        ctx.fillStyle = `${bright}50`;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderVoidZones(ctx: CanvasRenderingContext2D): void {
    for (const z of this.voidZones) {
      const alpha = Math.min(1, z.life / 0.8);
      ctx.save();
      ctx.globalAlpha = alpha * 0.78;
      ctx.fillStyle = `${z.color}66`;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, this.elapsedSeconds * 2, this.elapsedSeconds * 2 + Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private renderShockwaves(ctx: CanvasRenderingContext2D): void {
    for (const sw of this.bossShockwaves) {
      const t = Math.max(0, sw.life / Math.max(0.01, sw.maxLife));
      ctx.save();
      ctx.globalAlpha = t;
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 12 * t + 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 7 * t + 2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderLoot(ctx: CanvasRenderingContext2D): void {
    for (const item of this.loot) {
      const bob = Math.sin(item.bobOffset) * 3.5;
      ctx.save();
      ctx.translate(item.x, item.y + bob);

      if (item.kind === 'chest') {
        ctx.fillStyle = 'rgba(20, 16, 40, 0.36)';
        ctx.beginPath();
        ctx.ellipse(0, 16 - bob * 0.4, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 42);
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.fill();

        // Plump cartoon wooden treasure chest
        ctx.fillStyle = '#9a5b32';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(-22, -14, 44, 28, 7);
        ctx.fill();
        ctx.stroke();

        // Rounded lid highlight
        ctx.fillStyle = '#c47b47';
        ctx.beginPath();
        ctx.roundRect(-20, -12, 40, 11, 5);
        ctx.fill();

        // Gold straps & buckle
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-20, -2, 40, 5);
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-6, -5, 12, 11, 3);
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'xp') {
        // Chunky sky-blue cartoon crystal shard
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(-1.5, -2.5, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'coin') {
        // Shining spinning cartoon coin
        const squash = 0.55 + Math.abs(Math.cos(item.bobOffset * 0.9)) * 0.45;
        ctx.scale(squash, 1);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-2, -2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'heal') {
        // Cute cartoon emerald healing flask
        ctx.fillStyle = '#34d399';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 2, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.roundRect(-4, -10, 8, 6, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fffdf7';
        ctx.fillRect(-1.8, -2, 3.6, 8);
        ctx.fillRect(-4, 0.2, 8, 3.6);
      }
      ctx.restore();
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const moving = Math.hypot(p.vx, p.vy) > 15;
    const runCycle = moving ? Math.sin(p.animTime * 15) : 0;
    const bob = moving ? Math.abs(Math.sin(p.animTime * 15)) * 4.5 : Math.sin(p.animTime * 3.5) * 1.8;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Contact shadow
    ctx.fillStyle = 'rgba(20, 16, 40, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 19 + bob * 0.4, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp sky-blue hero ground ring
    ctx.strokeStyle = p.dodgeTimer > 0 ? '#38bdf8' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = p.dodgeTimer > 0 ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 3, 24, 0, Math.PI * 2);
    ctx.stroke();

    if (p.dodgeTimer > 0) ctx.globalAlpha = 0.68;

    // Squash & stretch when running, swinging, or dodging
    const sx = p.dodgeTimer > 0 ? 1.18 : p.swingAnim > 0 ? 1.08 : 1 - bob * 0.012;
    const sy = p.dodgeTimer > 0 ? 0.86 : p.swingAnim > 0 ? 0.94 : 1 + bob * 0.015;
    ctx.scale(sx, sy);

    // Little cartoon boots stepping during run cycle
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-6, 11 + runCycle * 4, 5.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6, 11 - runCycle * 4, 5.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(p.facing);

    // Flowing bright teal & gold cape trailing behind
    const capeWave = Math.sin(p.animTime * (moving ? 14 : 4)) * 5;
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#14b8a6';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.quadraticCurveTo(-24, -14 + capeWave, -30, -8 + capeWave);
    ctx.lineTo(-27, 8 + capeWave);
    ctx.quadraticCurveTo(-22, 14 + capeWave, -6, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold cape hem stripe
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -7 + capeWave);
    ctx.lineTo(-24, 7 + capeWave);
    ctx.stroke();

    // Exaggerated chunky cobalt-blue pauldrons with gold trim
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#2563eb';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-2, -15, 9.5, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-2, 15, 9.5, 7, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Slightly oversized heroic cartoon helm/head
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#3b82f6';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -bob * 0.4, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White helmet face stripe + cel highlight
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(-4, -5 - bob * 0.4, 6, 0, Math.PI * 2);
    ctx.fill();

    // Dark visor slot & glowing bright cyan cartoon eyes
    ctx.fillStyle = '#1b142c';
    ctx.beginPath();
    ctx.roundRect(4, -9 - bob * 0.4, 11, 18, 5);
    ctx.fill();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.ellipse(9.5, -4 - bob * 0.4, 3.2, 2.2, 0.2, 0, Math.PI * 2);
    ctx.ellipse(9.5, 4 - bob * 0.4, 3.2, 2.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Chunky golden crest plume on top of helm
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-10, -4 - bob * 0.4, 16, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Oversized glowing purple crystal greatsword (matches cartoon key art!)
    const swingOffset = p.swingAnim > 0 ? Math.sin((p.swingAnim / 0.2) * Math.PI) * 1.55 * p.swingSide : -0.48;
    ctx.save();
    ctx.rotate(swingOffset);

    // Crystal blade body
    ctx.fillStyle = '#a855f7';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, -5.5);
    ctx.lineTo(42, -4);
    ctx.lineTo(50, 0);
    ctx.lineTo(42, 4);
    ctx.lineTo(15, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright lavender highlight ridge on blade
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.moveTo(18, -2.5);
    ctx.lineTo(43, 0);
    ctx.lineTo(18, 0.8);
    ctx.closePath();
    ctx.fill();

    // Chunky golden crossguard
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#1b142c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(11, -11, 7, 22, 3);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const flash = e.hitFlash > 0;
    const speedMag = Math.hypot(e.vx, e.vy);
    const bounce = Math.abs(Math.sin(e.animTime * (speedMag > 25 ? 10 : 5))) * (e.kind === 'boss' ? 4 : 3.5);

    ctx.save();
    ctx.translate(e.x, e.y);

    // Elite rotating gold star-ring aura
    if (e.isElite) {
      ctx.save();
      ctx.rotate(e.animTime * 2.0);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Contact shadow
    ctx.fillStyle = 'rgba(20, 16, 40, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, e.r * 0.72, e.r * 0.96, e.r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive squash-and-stretch on windup / dash / hit
    const stretchX = e.state === 'dash' ? 1.24 : e.state === 'windup' ? 1.08 : 1;
    const stretchY = e.state === 'dash' ? 0.8 : e.state === 'windup' ? 0.92 : 1;
    ctx.scale(stretchX, stretchY);

    if (e.kind === 'boss') {
      // Malakor, The Rift Warden — matches vibrant cartoon boss portrait!
      const capeWave = Math.sin(e.animTime * 5) * 9;

      // Fluffy royal-violet shoulder cape
      ctx.fillStyle = '#9333ea';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-34, -8);
      ctx.quadraticCurveTo(-56, 22 + capeWave, -40, 44 + capeWave * 0.6);
      ctx.quadraticCurveTo(0, 36, 40, 44 - capeWave * 0.6);
      ctx.quadraticCurveTo(56, 22 - capeWave, 34, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky round purple-armored body/head
      ctx.fillStyle = flash ? '#ffffff' : e.bossPhase === 2 ? '#a21caf' : '#6d28d9';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, -bounce, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cel-shade highlight arc on armor
      if (!flash) {
        ctx.fillStyle = 'rgba(233, 213, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(-14, -18 - bounce, 14, 8, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Big curved indigo cartoon horns
      ctx.fillStyle = '#4c1d95';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-24, -22 - bounce);
      ctx.quadraticCurveTo(-50, -40 - bounce, -36, -64 - bounce);
      ctx.quadraticCurveTo(-24, -46 - bounce, -12, -32 - bounce);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(24, -22 - bounce);
      ctx.quadraticCurveTo(50, -40 - bounce, 36, -64 - bounce);
      ctx.quadraticCurveTo(24, -46 - bounce, 12, -32 - bounce);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Oversized crooked golden crown with magenta gem
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-18, -32 - bounce);
      ctx.lineTo(-14, -52 - bounce);
      ctx.lineTo(-4, -42 - bounce);
      ctx.lineTo(2, -56 - bounce);
      ctx.lineTo(10, -42 - bounce);
      ctx.lineTo(19, -50 - bounce);
      ctx.lineTo(18, -32 - bounce);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, -39 - bounce, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Big expressive cartoon eyes (magenta/amber)
      ctx.fillStyle = '#1b142c';
      ctx.beginPath();
      ctx.roundRect(-24, -14 - bounce, 48, 19, 8);
      ctx.fill();

      const eyeColor = e.bossPhase === 2 ? '#ff5c72' : '#fbbf24';
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(-11, -4 - bounce, 6.5, 0, Math.PI * 2);
      ctx.arc(11, -4 - bounce, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.arc(-13, -6 - bounce, 2.2, 0, Math.PI * 2);
      ctx.arc(9, -6 - bounce, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Chunky crystal greatsword swinging at side
      ctx.save();
      ctx.rotate(e.facing);
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(28, -7);
      ctx.lineTo(66, -5);
      ctx.lineTo(74, 0);
      ctx.lineTo(66, 5);
      ctx.lineTo(28, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'skeleton') {
      // Expressive playful cartoon skeleton knight!
      ctx.fillStyle = '#0d9488';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 6 - bounce * 0.4, e.r * 0.78, e.r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Oversized cream skull head
      ctx.fillStyle = flash ? '#ffffff' : '#fef3c7';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4 - bounce, e.r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cheek highlight
      if (!flash) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-5, -10 - bounce, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive dark comic eye sockets (glow red during windup!)
      ctx.fillStyle = e.state === 'windup' ? '#ff5c72' : '#1b142c';
      ctx.beginPath();
      ctx.arc(-5.5, -3 - bounce, 4, 0, Math.PI * 2);
      ctx.arc(5.5, -3 - bounce, 4, 0, Math.PI * 2);
      ctx.fill();

      // Tiny crooked cartoon grin
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 4 - bounce);
      ctx.lineTo(4, 4 - bounce);
      ctx.stroke();

      // Chunky cartoon blade
      ctx.save();
      ctx.rotate(e.facing);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(e.r * 0.58, -4, 18, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'cultist') {
      // Whimsical cartoon wizard with oversized pointed hat!
      ctx.fillStyle = flash ? '#ffffff' : '#9333ea';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-e.r * 0.8, -4 - bounce * 0.5, e.r * 1.6, e.r * 1.15, 8);
      ctx.fill();
      ctx.stroke();

      // Shadowed cozy face inside hood
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(0, -4 - bounce, e.r * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Big mischievous glowing yellow eyes
      ctx.fillStyle = e.state === 'windup' ? '#fde047' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(-4.5, -4 - bounce, 3.2, 0, Math.PI * 2);
      ctx.arc(4.5, -4 - bounce, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Oversized flopped pointed hat with gold brim
      ctx.fillStyle = flash ? '#ffffff' : '#7e22ce';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -10 - bounce, e.r * 1.08, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-12, -10 - bounce);
      ctx.quadraticCurveTo(-2, -36 - bounce, 14, -30 - bounce);
      ctx.lineTo(10, -10 - bounce);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(-11, -13 - bounce, 22, 4.5, 2);
      ctx.fill();

      // Charging orb telegraph
      if (e.state === 'windup') {
        const ox = Math.cos(e.facing) * 22;
        const oy = Math.sin(e.facing) * 22 - bounce;
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ox, oy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.arc(ox - 2, oy - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Bouncy playful Shadow Beast with pointy ears & glowing coral eyes!
      ctx.save();
      ctx.rotate(e.facing);

      // Flame tail wagging
      const wag = Math.sin(e.animTime * 16) * 5;
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-e.r * 1.05, wag, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Round furry body
      ctx.fillStyle = flash ? '#ffffff' : '#312e81';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.r * 1.12, e.r * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pointy cartoon ears
      ctx.beginPath();
      ctx.moveTo(2, -e.r * 0.6);
      ctx.lineTo(-4, -e.r * 1.25);
      ctx.lineTo(10, -e.r * 0.72);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, e.r * 0.6);
      ctx.lineTo(-4, e.r * 1.25);
      ctx.lineTo(10, e.r * 0.72);
      ctx.fill();
      ctx.stroke();

      // Big expressive coral eyes
      ctx.fillStyle = e.state === 'windup' ? '#fde047' : '#ff5c72';
      ctx.beginPath();
      ctx.arc(e.r * 0.48, -5.5, 4, 0, Math.PI * 2);
      ctx.arc(e.r * 0.48, 5.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.arc(e.r * 0.56, -6.5, 1.4, 0, Math.PI * 2);
      ctx.arc(e.r * 0.56, 4.5, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Little golden crown floating above Elite enemies
    if (e.isElite) {
      const cy = -e.r - 22 - bounce * 0.5;
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, cy + 6);
      ctx.lineTo(-10, cy - 3);
      ctx.lineTo(-4, cy + 1);
      ctx.lineTo(0, cy - 6);
      ctx.lineTo(4, cy + 1);
      ctx.lineTo(10, cy - 3);
      ctx.lineTo(9, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Chunky cartoon rounded health bar (non-boss)
    if (e.kind !== 'boss' && (e.hp < e.maxHp || e.isElite)) {
      const bw = e.isElite ? 52 : 38;
      const bh = e.isElite ? 7.5 : 6;
      const by = -e.r - (e.isElite ? 14 : 16);
      ctx.fillStyle = '#1b142c';
      ctx.beginPath();
      ctx.roundRect(-bw / 2 - 2, by - 2, bw + 4, bh + 4, 5);
      ctx.fill();
      ctx.fillStyle = e.isElite ? '#fbbf24' : '#ff5c72';
      ctx.beginPath();
      ctx.roundRect(-bw / 2, by, Math.max(0, bw * (e.hp / e.maxHp)), bh, 3.5);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderSlashArcs(ctx: CanvasRenderingContext2D): void {
    for (const arc of this.slashArcs) {
      const t = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.globalAlpha = t;
      ctx.lineCap = 'round';

      // Dark cartoon outline stroke underneath
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = (arc.isBoss ? 28 : arc.crit ? 22 : 17) * t;
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius * 0.87, arc.angle - arc.spread * 0.5, arc.angle + arc.spread * 0.5);
      ctx.stroke();

      // Bold saturated main slash crescent
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = (arc.isBoss ? 20 : arc.crit ? 15 : 11) * t;
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius * 0.87, arc.angle - arc.spread * 0.5, arc.angle + arc.spread * 0.5);
      ctx.stroke();

      // Crisp bright white leading edge
      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = (arc.isBoss ? 6.5 : 4) * t;
      ctx.beginPath();
      ctx.arc(0, 0, arc.radius * 0.93, arc.angle - arc.spread * 0.44, arc.angle + arc.spread * 0.44);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.rotate(ang);

      // Comet tail
      ctx.fillStyle = `${pr.color}88`;
      ctx.beginPath();
      ctx.ellipse(-pr.r * 0.9, 0, pr.r * 1.4, pr.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp outlined glowing orb
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, pr.r + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.arc(2, -2, pr.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderLightning(ctx: CanvasRenderingContext2D): void {
    for (const b of this.lightningBolts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 8;
      ctx.beginPath();
      b.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = b.color;
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      const a = Math.max(0, pt.life / pt.maxLife);
      const r = pt.size * a + 1.2;
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (r > 2.5) ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const progress = 1 - Math.max(0, ft.life / ft.maxLife);
      const popScale = progress < 0.18 ? 0.75 + (progress / 0.18) * 0.45 : 1.0;
      const a = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.6));
      ctx.globalAlpha = a;
      ctx.font = `700 ${Math.round(18 * ft.scale * popScale)}px "Fredoka", sans-serif`;
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1b142c';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
