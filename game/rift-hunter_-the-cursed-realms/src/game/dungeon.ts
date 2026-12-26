import {
  DOOR_WIDTH,
  Direction,
  DungeonMap,
  EnemySpawnPlan,
  Hazard,
  Obstacle,
  RoomModifierId,
  RoomNode,
  RoomType,
  WALL_THICKNESS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';
import { SeededRNG } from './rng';

const DIR_OFFSETS: Record<Direction, { dx: number; dy: number; opposite: Direction }> = {
  north: { dx: 0, dy: -1, opposite: 'south' },
  south: { dx: 0, dy: 1, opposite: 'north' },
  east: { dx: 1, dy: 0, opposite: 'west' },
  west: { dx: -1, dy: 0, opposite: 'east' },
};

const COMBAT_NAMES = [
  'Mossy Forest Ruins',
  'Azure Crystal Cave',
  'Sunstone Temple',
  'Glowcap Grotto',
  'Emerald Archway',
  'Prism Cavern',
  'Lantern Courtyard',
  'Toadstool Hollow',
];

const ELITE_NAMES = ['Floating Rune Isle', 'Starlit Sanctuary', 'Crownspire Altar'];
const TREASURE_NAMES = ['Golden Vault', 'Sparkling Treasury'];

const MODIFIERS: RoomModifierId[] = ['none', 'none', 'hasted_foes', 'rich_vein', 'blood_mist', 'volatile_rift'];

function rectIntersects(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  pad = 0
): boolean {
  return (
    ax - pad < bx + bw &&
    ax + aw + pad > bx &&
    ay - pad < by + bh &&
    ay + ah + pad > by
  );
}

function isNearDoorway(x: number, y: number, r: number): boolean {
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;
  const margin = 128 + r;
  // North / South doorways
  if (Math.abs(x - cx) < DOOR_WIDTH / 2 + 65 + r) {
    if (y < WALL_THICKNESS + margin || y > WORLD_HEIGHT - WALL_THICKNESS - margin) return true;
  }
  // West / East doorways
  if (Math.abs(y - cy) < DOOR_WIDTH / 2 + 65 + r) {
    if (x < WALL_THICKNESS + margin || x > WORLD_WIDTH - WALL_THICKNESS - margin) return true;
  }
  return false;
}

function isPointBlocked(x: number, y: number, r: number, obstacles: Obstacle[]): boolean {
  if (
    x - r < WALL_THICKNESS + 24 ||
    x + r > WORLD_WIDTH - WALL_THICKNESS - 24 ||
    y - r < WALL_THICKNESS + 24 ||
    y + r > WORLD_HEIGHT - WALL_THICKNESS - 24
  ) {
    return true;
  }
  for (const ob of obstacles) {
    if (rectIntersects(x - r, y - r, r * 2, r * 2, ob.x, ob.y, ob.w, ob.h, 12)) {
      return true;
    }
  }
  return false;
}

function buildObstacles(type: RoomType, rng: SeededRNG): Obstacle[] {
  const obs: Obstacle[] = [];
  if (type === 'start' || type === 'treasure') {
    // Symmetric corner pillars for framing without crowding
    const p = 52;
    obs.push(
      { x: 185, y: 155, w: p, h: p, kind: 'pillar' },
      { x: WORLD_WIDTH - 185 - p, y: 155, w: p, h: p, kind: 'pillar' },
      { x: 185, y: WORLD_HEIGHT - 155 - p, w: p, h: p, kind: 'pillar' },
      { x: WORLD_WIDTH - 185 - p, y: WORLD_HEIGHT - 155 - p, w: p, h: p, kind: 'pillar' }
    );
    return obs;
  }

  if (type === 'boss') {
    // Spacious arena with 4 widely spaced outer cover pillars for dodging ranged volleys
    const p = 58;
    obs.push(
      { x: 240, y: 180, w: p, h: p, kind: 'pillar' },
      { x: WORLD_WIDTH - 240 - p, y: 180, w: p, h: p, kind: 'pillar' },
      { x: 240, y: WORLD_HEIGHT - 180 - p, w: p, h: p, kind: 'pillar' },
      { x: WORLD_WIDTH - 240 - p, y: WORLD_HEIGHT - 180 - p, w: p, h: p, kind: 'pillar' }
    );
    return obs;
  }

  const pattern = rng.int(0, 3);
  if (pattern === 0) {
    // Classic nave pillars
    const xs = [300, WORLD_WIDTH - 354];
    const ys = [205, WORLD_HEIGHT - 259];
    for (const x of xs) {
      for (const y of ys) {
        obs.push({ x, y, w: 54, h: 54, kind: 'pillar' });
      }
    }
  } else if (pattern === 1) {
    // Central cracked altar + side ruins
    obs.push(
      { x: WORLD_WIDTH / 2 - 44, y: WORLD_HEIGHT / 2 - 36, w: 88, h: 72, kind: 'altar' },
      { x: 240, y: 200, w: 62, h: 44, kind: 'ruin' },
      { x: WORLD_WIDTH - 302, y: WORLD_HEIGHT - 244, w: 62, h: 44, kind: 'ruin' }
    );
  } else if (pattern === 2) {
    // Staggered colonnade
    obs.push(
      { x: 350, y: 190, w: 52, h: 52, kind: 'pillar' },
      { x: 350, y: WORLD_HEIGHT - 242, w: 52, h: 52, kind: 'pillar' },
      { x: WORLD_WIDTH - 402, y: 190, w: 52, h: 52, kind: 'pillar' },
      { x: WORLD_WIDTH - 402, y: WORLD_HEIGHT - 242, w: 52, h: 52, kind: 'pillar' }
    );
  } else {
    // Diagonal ruins with open central combat ring
    obs.push(
      { x: 265, y: 175, w: 72, h: 48, kind: 'ruin' },
      { x: WORLD_WIDTH - 337, y: 175, w: 72, h: 48, kind: 'ruin' },
      { x: 265, y: WORLD_HEIGHT - 223, w: 72, h: 48, kind: 'ruin' },
      { x: WORLD_WIDTH - 337, y: WORLD_HEIGHT - 223, w: 72, h: 48, kind: 'ruin' }
    );
  }

  return obs;
}

function buildHazards(
  type: RoomType,
  modifier: RoomModifierId,
  obstacles: Obstacle[],
  rng: SeededRNG
): Hazard[] {
  const hazards: Hazard[] = [];
  if (type === 'start' || type === 'treasure' || type === 'boss') return hazards;

  const count = modifier === 'volatile_rift' ? 4 : rng.chance(0.55) ? 2 : 0;
  for (let i = 0; i < count; i++) {
    for (let tries = 0; tries < 25; tries++) {
      const x = rng.range(WALL_THICKNESS + 140, WORLD_WIDTH - WALL_THICKNESS - 140);
      const y = rng.range(WALL_THICKNESS + 120, WORLD_HEIGHT - WALL_THICKNESS - 120);
      const r = modifier === 'volatile_rift' ? 46 : 36;
      if (isNearDoorway(x, y, r + 35)) continue;
      if (isPointBlocked(x, y, r + 14, obstacles)) continue;
      if (hazards.some((h) => Math.hypot(h.x - x, h.y - y) < r + h.r + 50)) continue;
      hazards.push({
        x,
        y,
        r,
        kind: modifier === 'volatile_rift' ? 'rift_vent' : 'spikes',
        cycle: rng.range(3.2, 4.4),
        phaseOffset: rng.range(0, 3.0),
        active: false,
        damage: modifier === 'volatile_rift' ? 16 : 12,
      });
      break;
    }
  }
  return hazards;
}

function findSafeSpawn(obstacles: Obstacle[], existing: Array<{ x: number; y: number }>, rng: SeededRNG): { x: number; y: number } {
  for (let tries = 0; tries < 40; tries++) {
    const x = rng.range(WALL_THICKNESS + 120, WORLD_WIDTH - WALL_THICKNESS - 120);
    const y = rng.range(WALL_THICKNESS + 110, WORLD_HEIGHT - WALL_THICKNESS - 110);
    if (isNearDoorway(x, y, 50)) continue;
    if (isPointBlocked(x, y, 30, obstacles)) continue;
    if (existing.some((p) => Math.hypot(p.x - x, p.y - y) < 68)) continue;
    return { x, y };
  }
  return { x: WORLD_WIDTH / 2 + rng.range(-120, 120), y: WORLD_HEIGHT / 2 + rng.range(-70, 70) };
}

function buildSpawns(
  type: RoomType,
  depth: number,
  obstacles: Obstacle[],
  rng: SeededRNG
): EnemySpawnPlan[] {
  const plans: EnemySpawnPlan[] = [];
  if (type === 'start' || type === 'treasure') return plans;

  if (type === 'boss') {
    plans.push({
      kind: 'boss',
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2 - 40,
      isElite: false,
    });
    return plans;
  }

  if (type === 'elite') {
    // Guaranteed elite champion + balanced retinue
    const eliteKind: EnemySpawnPlan['kind'] = rng.pick(['skeleton', 'cultist', 'hound']);
    const pos = findSafeSpawn(obstacles, plans, rng);
    plans.push({ kind: eliteKind, x: pos.x, y: pos.y, isElite: true });

    const adds = 2 + Math.min(2, Math.floor(depth / 2));
    for (let i = 0; i < adds; i++) {
      const p = findSafeSpawn(obstacles, plans, rng);
      const kind: EnemySpawnPlan['kind'] = rng.pick(['skeleton', 'cultist', 'hound']);
      plans.push({ kind, x: p.x, y: p.y, isElite: false });
    }
    return plans;
  }

  // Regular combat room scales smoothly with depth
  const baseCount = Math.min(8, 3 + Math.floor(depth * 0.9) + rng.int(0, 1));
  for (let i = 0; i < baseCount; i++) {
    const p = findSafeSpawn(obstacles, plans, rng);
    let kind: EnemySpawnPlan['kind'] = 'skeleton';
    const roll = rng.next();
    if (depth <= 1) {
      kind = roll < 0.65 ? 'skeleton' : roll < 0.88 ? 'cultist' : 'hound';
    } else {
      kind = roll < 0.4 ? 'skeleton' : roll < 0.72 ? 'cultist' : 'hound';
    }
    plans.push({ kind, x: p.x, y: p.y, isElite: false });
  }
  return plans;
}

/**
 * Generates a connected, BFS-verified dungeon map using a seeded PRNG.
 * Guarantees: Entrance, Treasure room, 1-2 Elite rooms, reachable Boss room.
 */
export function generateDungeon(seed: number): DungeonMap {
  const rng = new SeededRNG(seed);
  const targetRoomCount = rng.int(7, 8);

  const grid = new Map<string, RoomNode>();
  const rooms: RoomNode[] = [];
  const key = (gx: number, gy: number) => `${gx},${gy}`;

  const start: RoomNode = {
    id: 0,
    gx: 0,
    gy: 0,
    type: 'start',
    depth: 0,
    name: 'Sunlit Gate',
    modifier: 'none',
    connections: {},
    obstacles: buildObstacles('start', rng),
    hazards: [],
    spawns: [],
    chests: [],
    visited: true,
    cleared: true,
    relicDropped: false,
  };
  grid.set(key(0, 0), start);
  rooms.push(start);

  const dirs: Direction[] = ['north', 'south', 'east', 'west'];

  // Organic random walk expansion from existing nodes
  let attempts = 0;
  while (rooms.length < targetRoomCount && attempts < 200) {
    attempts++;
    const parent = rng.pick(rooms);
    const dir = rng.pick(dirs);
    const nx = parent.gx + DIR_OFFSETS[dir].dx;
    const ny = parent.gy + DIR_OFFSETS[dir].dy;
    const k = key(nx, ny);
    if (grid.has(k)) continue;
    // Keep map compact for easy minimap readability
    if (Math.abs(nx) > 3 || Math.abs(ny) > 2) continue;

    const node: RoomNode = {
      id: rooms.length,
      gx: nx,
      gy: ny,
      type: 'combat',
      depth: 0,
      name: rng.pick(COMBAT_NAMES),
      modifier: 'none',
      connections: {},
      obstacles: [],
      hazards: [],
      spawns: [],
      chests: [],
      visited: false,
      cleared: false,
      relicDropped: false,
    };

    parent.connections[dir] = node.id;
    node.connections[DIR_OFFSETS[dir].opposite] = parent.id;

    // Occasionally add a loop connection to an adjacent existing room
    for (const d of dirs) {
      const neighbor = grid.get(key(nx + DIR_OFFSETS[d].dx, ny + DIR_OFFSETS[d].dy));
      if (neighbor && neighbor.id !== parent.id && rng.chance(0.28)) {
        node.connections[d] = neighbor.id;
        neighbor.connections[DIR_OFFSETS[d].opposite] = node.id;
      }
    }

    grid.set(k, node);
    rooms.push(node);
  }

  // BFS from start to compute exact shortest depths and verify connectivity
  const queue: number[] = [0];
  const dist = new Map<number, number>([[0, 0]]);
  while (queue.length > 0) {
    const id = queue.shift()!;
    const room = rooms[id];
    const d = dist.get(id)!;
    room.depth = d;
    for (const nextId of Object.values(room.connections)) {
      if (nextId !== undefined && !dist.has(nextId)) {
        dist.set(nextId, d + 1);
        queue.push(nextId);
      }
    }
  }

  // Assign Boss room to the farthest room from start
  const nonStart = rooms.filter((r) => r.id !== 0).sort((a, b) => b.depth - a.depth);
  const bossRoom = nonStart[0];
  bossRoom.type = 'boss';
  bossRoom.name = 'Warden’s Astral Keep';

  // Guarantee at least one Elite room and one Treasure room
  const remaining = nonStart.slice(1);
  if (remaining.length >= 1) {
    const elite1 = remaining[0];
    elite1.type = 'elite';
    elite1.name = rng.pick(ELITE_NAMES);
  }
  if (remaining.length >= 4) {
    // Second elite room deeper in the dungeon for richer relic buildcrafting
    const elite2 = remaining[1];
    elite2.type = 'elite';
    elite2.name = rng.pick(ELITE_NAMES);
  }
  const treasureCandidates = remaining.filter((r) => r.type === 'combat');
  if (treasureCandidates.length > 0) {
    const tRoom = rng.pick(treasureCandidates);
    tRoom.type = 'treasure';
    tRoom.name = rng.pick(TREASURE_NAMES);
    tRoom.cleared = true;
    tRoom.chests = [
      { x: WORLD_WIDTH / 2 - 80, y: WORLD_HEIGHT / 2, opened: false },
      { x: WORLD_WIDTH / 2 + 80, y: WORLD_HEIGHT / 2, opened: false },
    ];
  }

  // Populate obstacles, modifiers, hazards, and validated spawns
  let combatNameIdx = 0;
  const shuffledCombatNames = rng.shuffle(COMBAT_NAMES);
  for (const room of rooms) {
    if (room.type === 'start') continue;
    if (room.type === 'combat') {
      room.name = shuffledCombatNames[combatNameIdx % shuffledCombatNames.length];
      combatNameIdx++;
      room.modifier = rng.pick(MODIFIERS);
    } else if (room.type === 'elite') {
      room.modifier = rng.chance(0.5) ? rng.pick(['blood_mist', 'rich_vein', 'volatile_rift'] as RoomModifierId[]) : 'none';
    }
    room.obstacles = buildObstacles(room.type, rng);
    room.hazards = buildHazards(room.type, room.modifier, room.obstacles, rng);
    room.spawns = buildSpawns(room.type, room.depth, room.obstacles, rng);
  }

  return {
    seed,
    rooms,
    startRoomId: 0,
    bossRoomId: bossRoom.id,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  };
}
