import {
  LoreEntryDef,
  NamedGuardianDef,
  StoryChapterDef,
  StoryMilestoneDef,
  StoryRewardDef,
  StorySceneDef,
  StorySpeakerId,
  ASSET_PATHS,
} from './types';

export const STORY_CHAPTERS: StoryChapterDef[] = [
  {
    id: 1,
    numeral: 'I',
    title: 'The Broken Gate',
    description: 'The Sunlit Gate hums with fractured light. Step into the living dungeon and discover why its chambers rebuild themselves.',
    summary:
      'Long ago, the Heart of the Rift balanced every realm. A failed ritual shattered it, trapping its guardians in endless stone. The Hunter steps inside searching for the cause.',
    accent: '#38bdf8',
  },
  {
    id: 2,
    numeral: 'II',
    title: 'Echoes of the Guardians',
    description: 'Ancient protectors still guard these shifting rooms. A mysterious Lantern-Keeper steps from the mist and knows more than she shares.',
    summary:
      'Not every foe is a monster—some are sworn wardens caught in a broken oath. Lira, the Lantern-Keeper, guides the Hunter onward while eyeing the pendant at their throat.',
    accent: '#2dd4bf',
  },
  {
    id: 3,
    numeral: 'III',
    title: 'The Memory Beneath',
    description: 'Beyond the Warden’s Keep lie deeper echoes of the ritual itself—and a clue tied directly to the Hunter’s own past.',
    summary:
      'The seal used to shatter the Heart bears a mark from the Hunter’s childhood home. The deeper rift keeps growing, holding back a larger truth waiting in future chapters.',
    accent: '#c084fc',
  },
];

export const NAMED_GUARDIANS: NamedGuardianDef[] = [
  {
    id: 'bren',
    name: 'Bramble-Oath Bren',
    title: 'Mossy Gate Protector',
    portraitKey: 'guardian',
    description: 'A gentle stone sentinel wrapped in roots and carved teal runes. Even fractured by the Rift, he stands watch over sunlit ruins.',
    introLine: 'Turn back, traveler—the gate mends itself with every footstep you take.',
    loreHint: 'Challenge an Elite room inside the Rift to meet this ancient protector.',
    accent: '#4ade80',
  },
  {
    id: 'vesper',
    name: 'Vespera, Glass Cantor',
    title: 'Prism Choir Keeper',
    portraitKey: 'guardian',
    description: 'Once tasked with singing the Heart’s harmony across crystal caverns, her voice now rings in sharp, dangerous arcs of light.',
    introLine: 'Do you hear the dissonance? One chord broke the world in two.',
    loreHint: 'Venture deeper to face another Elite champion.',
    accent: '#38bdf8',
  },
  {
    id: 'malakor',
    name: 'Malakor, the Rift Warden',
    title: 'Crowned Seal-Bearer',
    portraitKey: 'warden',
    description: 'Towering master of the Astral Keep. His crooked golden crown channels the last unbroken ring of the shattered Heart.',
    introLine: 'So another bearer of that mark returns… Show me you can survive the echo!',
    loreHint: 'Reach the farthest chamber on any floor to confront Malakor.',
    accent: '#c084fc',
  },
];

export const STORY_REWARDS: Record<string, StoryRewardDef> = {
  rew_opening: {
    id: 'rew_opening',
    label: 'Opening Shard Gift',
    shards: 15,
    loreId: 'lore_heart',
  },
  rew_first_discovery: {
    id: 'rew_first_discovery',
    label: 'Gate Clue Discovery',
    shards: 20,
    loreId: 'lore_gate',
  },
  rew_guardian_bren: {
    id: 'rew_guardian_bren',
    label: 'Sentinel Portrait & Lore',
    shards: 25,
    portraitId: 'guardian',
    loreId: 'lore_protectors',
  },
  rew_guide_lira: {
    id: 'rew_guide_lira',
    label: 'Lira Portrait & Title',
    shards: 35,
    portraitId: 'guide',
    titleId: 'lantern_friend',
    loreId: 'lore_lantern',
  },
  rew_post_boss: {
    id: 'rew_post_boss',
    label: 'Chapter I Complete · Title & Portrait',
    shards: 60,
    titleId: 'gate_breaker',
    portraitId: 'warden',
    loreId: 'lore_crown',
  },
  rew_echo_memory: {
    id: 'rew_echo_memory',
    label: 'Chapter III Clue · Crest & Title',
    shards: 75,
    titleId: 'echo_keeper',
    portraitId: 'heart',
    loreId: 'lore_ritual',
  },
};

export const LORE_ENTRIES: LoreEntryDef[] = [
  {
    id: 'lore_heart',
    chapter: 1,
    title: 'The Heart of the Rift',
    lockedHint: 'Begin your journey at the Sunlit Gate.',
    body: 'Before the shatter, the Heart was a radiant prism linking forest, crystal, temple, and cavern into one steady rhythm. When the ritual cracked its core, every doorway forgot where it belonged.',
    sourceLabel: 'Opening Vision',
  },
  {
    id: 'lore_gate',
    chapter: 1,
    title: 'Living Masonry',
    lockedHint: 'Clear 2 chambers in a single descent.',
    body: 'Runes carved inside the doorway arches stay warm long after battle ends. They do not decay—they rearrange themselves like puzzle tiles waiting for a specific visitor.',
    sourceLabel: 'Early Discovery',
  },
  {
    id: 'lore_protectors',
    chapter: 1,
    title: 'Oath of the Moss',
    lockedHint: 'Encounter an Elite guardian in the Rift.',
    body: 'Bramble-Oath Bren never wanted conquest. His armor bears the crest of the Rift Keepers—defenders who locked the doors from the inside to hold a greater storm at bay.',
    sourceLabel: 'Bramble-Oath Bren',
  },
  {
    id: 'lore_lantern',
    chapter: 2,
    title: 'The Lantern-Keeper',
    lockedHint: 'Clear 4 chambers to draw out the guide.',
    body: 'Lira carries a cyan wick lit before the shatter. She insists she only guides lost travelers, yet she knows the exact name of the village etched onto the Hunter’s pendant.',
    sourceLabel: 'Lira’s Meeting',
  },
  {
    id: 'lore_crown',
    chapter: 2,
    title: 'The Warden’s Heavy Crown',
    lockedHint: 'Defeat Malakor inside the Astral Keep.',
    body: 'Malakor’s crown was never a trophy—it is a stabilizer ring. Defeating him opens a deeper layer of the Rift and reveals a half-burned sigil pressed into the inner stone.',
    sourceLabel: 'Astral Keep Victory',
  },
  {
    id: 'lore_pendant',
    chapter: 2,
    title: 'A Familiar Mark',
    lockedHint: 'Defeat Malakor to uncover his final clue.',
    body: 'The diamond crest hidden beneath Malakor’s throne matches the charm around the Hunter’s neck—identical down to the tiny notch along the right edge.',
    sourceLabel: 'Post-Boss Echo',
  },
  {
    id: 'lore_ritual',
    chapter: 3,
    title: 'The Second Seal',
    lockedHint: 'Reach deeper into the endless Rift (7+ rooms cleared).',
    body: 'Two mages stood at the Heart the night it broke. One fled outward with a tiny child; the other remained inside to bind the fracture. Whose voice echoes from the deep?',
    sourceLabel: 'Chapter III Fragment',
  },
  {
    id: 'lore_fracture',
    chapter: 3,
    title: 'Beyond the Third Door',
    lockedHint: 'Continue deeper into Floor 2 of the endless Rift.',
    body: 'The deeper stones glow warmer than the surface. Whatever sleeps below the Astral Keep is not angry—it is waiting for someone to finish the ritual properly.',
    sourceLabel: 'Deep Rift Echo',
  },
];

export const STORY_SCENES: Record<string, StorySceneDef> = {
  scene_opening: {
    id: 'scene_opening',
    title: 'The Shattered Heart',
    chapter: 1,
    subtitle: 'Prologue · The Sunlit Gate',
    accent: '#38bdf8',
    rewardId: 'rew_opening',
    loreIds: ['lore_heart'],
    lines: [
      {
        speaker: 'narrator',
        speakerName: 'The Rift',
        speakerRole: 'Living Legend',
        text: 'Once, the Heart of the Rift linked every bright realm in harmony. Then a single failed ritual shattered it into drifting crystal shards.',
      },
      {
        speaker: 'narrator',
        speakerName: 'The Rift',
        speakerRole: 'Living Legend',
        text: 'Trapped inside shifting ruins, its guardians still rebuild every chamber without end—waiting for someone brave enough to cross.',
      },
      {
        speaker: 'hunter',
        speakerName: 'Rift Hunter',
        speakerRole: 'Wandering Knight',
        text: 'The pendant led me straight to this gate. Whatever broke the Heart… I’m going in to find out.',
      },
    ],
  },
  scene_first_discovery: {
    id: 'scene_first_discovery',
    title: 'Warm Stones',
    chapter: 1,
    subtitle: 'Chapter I · First Discovery',
    accent: '#2dd4bf',
    rewardId: 'rew_first_discovery',
    loreIds: ['lore_gate'],
    lines: [
      {
        speaker: 'hunter',
        speakerName: 'Rift Hunter',
        speakerRole: 'Wandering Knight',
        text: 'These flagstones aren’t cold ruins—they hum. Like the whole dungeon rearranges itself whenever I step through a portal.',
      },
      {
        speaker: 'narrator',
        speakerName: 'Memory Shard',
        speakerRole: 'Echo of Stone',
        text: 'A tiny blue sliver pulses inside the arch, whispering: “Keep moving forward. The gate remembers those who return.”',
      },
    ],
  },
  scene_guardian_bren: {
    id: 'scene_guardian_bren',
    title: 'Bramble-Oath Bren',
    chapter: 1,
    subtitle: 'Named Guardian Encounter',
    accent: '#4ade80',
    rewardId: 'rew_guardian_bren',
    loreIds: ['lore_protectors'],
    lines: [
      {
        speaker: 'bren',
        speakerName: 'Bramble-Oath Bren',
        speakerRole: 'Ancient Protector',
        text: 'Hold, little knight! These stones were locked from within. Even fractured, I swore to keep curious blades away from the core!',
      },
      {
        speaker: 'hunter',
        speakerName: 'Rift Hunter',
        speakerRole: 'Wandering Knight',
        text: 'You’re not a monster—you’re guarding something! Stand aside, or test my steel.',
      },
    ],
  },
  scene_guide_lira: {
    id: 'scene_guide_lira',
    title: 'The Lantern-Keeper',
    chapter: 2,
    subtitle: 'Chapter II · A Mysterious Guide',
    accent: '#2dd4bf',
    rewardId: 'rew_guide_lira',
    loreIds: ['lore_lantern'],
    lines: [
      {
        speaker: 'lira',
        speakerName: 'Lira',
        speakerRole: 'Lantern-Keeper',
        text: 'Easy there—lower your crystal blade! My lantern still burns from before the shatter. I’ve watched a hundred travelers turn back here.',
      },
      {
        speaker: 'lira',
        speakerName: 'Lira',
        speakerRole: 'Lantern-Keeper',
        text: 'Wait… that diamond pendant at your collar. You shouldn’t have that mark. Be careful when you reach Malakor’s keep.',
      },
    ],
  },
  scene_boss_malakor: {
    id: 'scene_boss_malakor',
    title: 'The Astral Keep',
    chapter: 2,
    subtitle: 'Boss Encounter · Malakor',
    accent: '#c084fc',
    lines: [
      {
        speaker: 'malakor',
        speakerName: 'Malakor',
        speakerRole: 'The Rift Warden',
        text: 'So the gate chose another knight wearing the old crest. My crown holds this crumbling floor together!',
      },
      {
        speaker: 'malakor',
        speakerName: 'Malakor',
        speakerRole: 'The Rift Warden',
        text: 'If you wish to read the seal behind my throne, prove you won’t break like the Heart did!',
      },
    ],
  },
  scene_post_boss: {
    id: 'scene_post_boss',
    title: 'Beneath the Crown',
    chapter: 2,
    subtitle: 'Chapter Advancement · First Victory',
    accent: '#fbbf24',
    rewardId: 'rew_post_boss',
    loreIds: ['lore_crown', 'lore_pendant'],
    lines: [
      {
        speaker: 'malakor',
        speakerName: 'Malakor',
        speakerRole: 'The Rift Warden',
        text: 'Enough… my vow holds no longer. Look behind the pillar. The Rift opens deeper than even I could guard.',
      },
      {
        speaker: 'hunter',
        speakerName: 'Rift Hunter',
        speakerRole: 'Wandering Knight',
        text: 'That carved seal… it matches my pendant notch for notch. Who started this ritual?',
      },
      {
        speaker: 'lira',
        speakerName: 'Lira',
        speakerRole: 'Lantern-Keeper',
        text: 'The dungeon is endless, Hunter. Descend whenever you’re ready—the next echo holds your answer.',
      },
    ],
  },
  scene_echo_memory: {
    id: 'scene_echo_memory',
    title: 'The Second Seal',
    chapter: 3,
    subtitle: 'Chapter III · The Memory Beneath',
    accent: '#c084fc',
    rewardId: 'rew_echo_memory',
    loreIds: ['lore_ritual', 'lore_fracture'],
    lines: [
      {
        speaker: 'lira',
        speakerName: 'Lira',
        speakerRole: 'Lantern-Keeper',
        text: 'I can’t hide it any longer. Two keepers stood beside the Heart the night it fractured—and one of them carried your family’s emblem.',
      },
      {
        speaker: 'heart',
        speakerName: 'Echo of the Heart',
        speakerRole: 'Distant Voice',
        text: '“Keep the lantern lit until the bearer returns…”',
      },
      {
        speaker: 'hunter',
        speakerName: 'Rift Hunter',
        speakerRole: 'Wandering Knight',
        text: 'Then the story doesn’t end here. There’s a whole deeper Rift waiting to be mended.',
      },
    ],
  },
};

export const STORY_MILESTONES: StoryMilestoneDef[] = [
  {
    id: 'ms_opening',
    chapter: 1,
    title: 'Cross the Sunlit Gate',
    conditionHint: 'Witness the opening vision on entering the Rift.',
    sceneId: 'scene_opening',
    rewardId: 'rew_opening',
  },
  {
    id: 'ms_first_discovery',
    chapter: 1,
    title: 'Warm Flagstones',
    conditionHint: 'Clear 2 chambers in a single run.',
    sceneId: 'scene_first_discovery',
    rewardId: 'rew_first_discovery',
  },
  {
    id: 'ms_guardian_bren',
    chapter: 1,
    title: 'Meet Bramble-Oath Bren',
    conditionHint: 'Enter an Elite guardian chamber.',
    sceneId: 'scene_guardian_bren',
    rewardId: 'rew_guardian_bren',
  },
  {
    id: 'ms_guide_lira',
    chapter: 2,
    title: 'The Lantern-Keeper',
    conditionHint: 'Clear 4 chambers to awaken Lira’s echo.',
    sceneId: 'scene_guide_lira',
    rewardId: 'rew_guide_lira',
  },
  {
    id: 'ms_post_boss',
    chapter: 2,
    title: 'Claim the Astral Seal',
    conditionHint: 'Defeat Malakor, the Rift Warden.',
    sceneId: 'scene_post_boss',
    rewardId: 'rew_post_boss',
  },
  {
    id: 'ms_echo_memory',
    chapter: 3,
    title: 'The Second Seal',
    conditionHint: 'Clear 7 chambers total across a deep run (or enter Floor 2).',
    sceneId: 'scene_echo_memory',
    rewardId: 'rew_echo_memory',
  },
];

export function getSpeakerPortrait(speaker: StorySpeakerId): string {
  switch (speaker) {
    case 'hunter':
      return ASSET_PATHS.hunterPortrait;
    case 'lira':
      return ASSET_PATHS.guidePortrait;
    case 'bren':
      return ASSET_PATHS.guardianPortrait;
    case 'malakor':
      return ASSET_PATHS.bossPortrait;
    case 'heart':
    case 'narrator':
    default:
      return ASSET_PATHS.heartCrest;
  }
}

export function getStorySceneById(id: string): StorySceneDef | undefined {
  return STORY_SCENES[id];
}
