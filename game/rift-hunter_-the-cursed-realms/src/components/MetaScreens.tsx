import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Lock,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  PERMANENT_UPGRADES,
  RELIC_POOL,
  computeEffectiveBaseStats,
  getAchievementMetricValue,
  getPermanentUpgradeCost,
} from '../game/data';
import { parseSeedInput } from '../game/rng';
import {
  ASSET_PATHS,
  GameSettings,
  PermanentUpgradeDef,
  SaveData,
} from '../game/types';
import { RelicIcon } from './Icons';

export const SettingsModal: React.FC<{
  settings: GameSettings;
  lastSeed: number | null;
  hasActiveRun?: boolean;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onReplayTutorial?: () => void;
  onResetSave: () => void;
  onClose: () => void;
}> = ({
  settings,
  lastSeed,
  hasActiveRun = false,
  onUpdate,
  onReplayTutorial,
  onResetSave,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c1628]/80 backdrop-blur-[2px] p-4">
      <div className="rf-panel rf-animate-in w-full max-w-xl rounded-3xl p-5 sm:p-6 flex flex-col gap-5 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b-2 border-[#12182b]/60 pb-3">
          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
            style={{ textShadow: '0 3px 0 #12182b' }}
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>

        {/* Control Scheme Selector */}
        <div className="flex flex-col gap-2">
          <div className="font-display text-sm font-semibold text-[#fffdf7]">Control Scheme</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onUpdate({ controlScheme: 'easy' })}
              className={`text-left p-3.5 rounded-2xl border-[2.5px] cursor-pointer transition-all ${
                settings.controlScheme === 'easy'
                  ? 'bg-[#2c426e] border-[#fbbf24] shadow-[0_3px_0_#12182b]'
                  : 'bg-[#16233d] border-[#12182b] hover:border-[#38bdf8]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#fffdf7]">Easy Mode</span>
                {settings.controlScheme === 'easy' && (
                  <Check className="w-4 h-4 text-[#fbbf24] stroke-[3]" />
                )}
              </div>
              <p className="text-xs text-[#c7d6ee] mt-1 font-medium leading-relaxed">
                One-thumb movement with automatic targeting and attacks. Dodge and Nova stay ready.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onUpdate({ controlScheme: 'manual' })}
              className={`text-left p-3.5 rounded-2xl border-[2.5px] cursor-pointer transition-all ${
                settings.controlScheme === 'manual'
                  ? 'bg-[#2c426e] border-[#fbbf24] shadow-[0_3px_0_#12182b]'
                  : 'bg-[#16233d] border-[#12182b] hover:border-[#38bdf8]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#fffdf7]">Manual Combat</span>
                {settings.controlScheme === 'manual' && (
                  <Check className="w-4 h-4 text-[#fbbf24] stroke-[3]" />
                )}
              </div>
              <p className="text-xs text-[#c7d6ee] mt-1 font-medium leading-relaxed">
                Left movement stick plus dedicated right-hand Attack button with drag aiming.
              </p>
            </button>
          </div>
        </div>

        {/* Audio Sliders */}
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-semibold text-[#fffdf7]">Audio</span>
            <button
              type="button"
              onClick={() => onUpdate({ muted: !settings.muted })}
              className="rf-btn-secondary px-3 py-1.5 rounded-xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[38px]"
            >
              {settings.muted ? (
                <>
                  <VolumeX className="w-4 h-4 text-[#ff5c72]" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#fbbf24]" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-bold text-[#c7d6ee]">
              <span>Ambient Music</span>
              <span className="font-mono-num text-[#fffdf7]">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) })}
              className="rf-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-bold text-[#c7d6ee]">
              <span>Sound Effects</span>
              <span className="font-mono-num text-[#fffdf7]">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) })}
              className="rf-slider w-full"
            />
          </label>
        </div>

        {/* Gameplay Toggles */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onUpdate({ showTutorial: !settings.showTutorial })}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-display font-bold border-[2.5px] cursor-pointer flex items-center justify-between min-h-[42px] transition-all ${
              settings.showTutorial
                ? 'bg-[#2c426e] border-[#2dd4bf] text-[#fffdf7]'
                : 'bg-[#16233d] border-[#12182b] text-[#8fa6c9]'
            }`}
          >
            <span>Tutorial Hints</span>
            <span className={settings.showTutorial ? 'text-[#2dd4bf]' : 'text-[#8fa6c9]'}>
              {settings.showTutorial ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onUpdate({ screenShake: !settings.screenShake })}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-display font-bold border-[2.5px] cursor-pointer flex items-center justify-between min-h-[42px] transition-all ${
              settings.screenShake
                ? 'bg-[#2c426e] border-[#2dd4bf] text-[#fffdf7]'
                : 'bg-[#16233d] border-[#12182b] text-[#8fa6c9]'
            }`}
          >
            <span>Screen Shake</span>
            <span className={settings.screenShake ? 'text-[#2dd4bf]' : 'text-[#8fa6c9]'}>
              {settings.screenShake ? 'On' : 'Off'}
            </span>
          </button>
        </div>

        {/* Replay Tutorial */}
        {onReplayTutorial && (
          <div className="bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="font-display text-xs sm:text-sm font-bold text-[#fffdf7]">
                Interactive Tutorial
              </div>
              <div className="text-[11px] font-semibold text-[#9fb6d9]">
                {hasActiveRun
                  ? 'Safely pauses your current run and restores it when finished.'
                  : 'Practice movement, combat, dodging, and upgrades anytime.'}
              </div>
            </div>
            <button
              type="button"
              onClick={onReplayTutorial}
              className="rf-btn-secondary px-3.5 py-2 rounded-xl text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[40px]"
            >
              <Play className="w-3.5 h-3.5 text-[#38bdf8] fill-current" />
              <span>Replay Tutorial</span>
            </button>
          </div>
        )}

        {/* Save Management & Reset Confirmation */}
        <div className="border-t-2 border-[#12182b]/60 pt-3 flex items-center justify-between gap-3">
          <div className="text-[11px] font-bold text-[#8fa6c9] font-mono-num">
            {lastSeed ? `Last Seed #${lastSeed}` : 'Local save active'}
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-bold text-[#ff8fa0] hover:text-[#ffb3bf] flex items-center gap-1.5 cursor-pointer py-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Save</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#ff5c72] font-bold">Erase all progress?</span>
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#ff5c72] text-[#fffdf7] border-2 border-[#12182b] text-xs font-display font-bold cursor-pointer shadow-[0_2px_0_#12182b]"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-xl bg-[#27385c] text-[#fffdf7] border-2 border-[#12182b] text-xs font-display font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ProgressionScreen: React.FC<{
  save: SaveData;
  onStartSeededRun: (seed: number | null) => void;
  onOpenUpgrades: () => void;
  onBack: () => void;
}> = ({ save, onStartSeededRun, onOpenUpgrades, onBack }) => {
  const [seedInput, setSeedInput] = useState(save.lastSeed ? String(save.lastSeed) : '');
  const base = computeEffectiveBaseStats(save);

  const launchSeed = () => {
    const parsed = parseSeedInput(seedInput);
    onStartSeededRun(parsed);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#132238] p-4 sm:p-6">
      <div className="rf-panel rf-animate-in w-full max-w-5xl rounded-3xl p-5 sm:p-7 flex flex-col gap-5 max-h-[94dvh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#12182b]/60 pb-3">
          <div className="flex items-center gap-3">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
              style={{ textShadow: '0 3px 0 #12182b' }}
            >
              Rift Hunter
            </h2>
            <span className="text-xs font-bold text-[#c084fc] font-mono-num flex items-center gap-1 bg-[#16233d] border-2 border-[#12182b] rounded-xl px-2.5 py-1">
              <Sparkles className="w-3.5 h-3.5" />
              {save.shards} Shards
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <Shield className="w-4 h-4 text-[#c084fc]" />
              <span>Permanent Upgrades</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Title</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Portrait & Seeded Run */}
          <div className="md:col-span-4 flex flex-col gap-3">
            <div
              className="relative rounded-3xl overflow-hidden border-[3px] border-[#fbbf24] aspect-square bg-[#16233d]"
              style={{ boxShadow: '0 5px 0 #12182b' }}
            >
              <img
                src={ASSET_PATHS.hunterPortrait}
                alt="Rift Hunter"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 bg-gradient-to-t from-[#0d1628]/92 via-[#0d1628]/55 to-transparent">
                <div
                  className="font-display text-xl font-bold text-[#fffdf7]"
                  style={{ textShadow: '0 2px 0 #12182b' }}
                >
                  Lone Hunter
                </div>
                <div className="text-xs font-bold text-[#ffe066]">
                  {save.stats.bossesDefeated > 0 ? 'Warden Slayer' : 'Initiate of the Rift'}
                </div>
              </div>
            </div>

            <div className="bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3.5 flex flex-col gap-2">
              <label className="font-display text-xs font-semibold text-[#c7d6ee]">
                Optional Run Seed
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="Random seed"
                  className="flex-1 min-w-0 bg-[#213254] border-2 border-[#12182b] rounded-xl px-3 py-2 text-xs text-[#fffdf7] font-mono-num font-bold placeholder:text-[#8fa6c9] focus:outline-none focus:border-[#fbbf24]"
                />
                <button
                  type="button"
                  onClick={launchSeed}
                  className="rf-btn-primary px-4 py-2 rounded-xl text-xs font-display font-bold flex items-center gap-1 cursor-pointer shrink-0 min-h-[40px]"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Play</span>
                </button>
              </div>
            </div>
          </div>

          {/* Stats & Lifetime Records */}
          <div className="md:col-span-8 flex flex-col gap-4">
            <div>
              <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider mb-2">
                Starting Combat Stats (With Permanent Upgrades)
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3.5">
                <MiniStat label="Max HP" value={Math.round(base.maxHp)} accent="#ff5c72" />
                <MiniStat label="Damage" value={Math.round(base.damage)} accent="#fbbf24" />
                <MiniStat label="Atk Spd" value={base.attackSpeed.toFixed(2)} accent="#38bdf8" />
                <MiniStat label="Crit %" value={`${Math.round(base.critChance * 100)}%`} accent="#ffe066" />
                <MiniStat label="Defense" value={base.defense.toFixed(1)} accent="#2dd4bf" />
                <MiniStat label="Gold x" value={`${base.goldMultiplier.toFixed(2)}x`} accent="#fbbf24" />
              </div>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider mb-2">
                Lifetime Records
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3.5">
                <MiniStat label="Runs Started" value={save.stats.runsStarted} />
                <MiniStat label="Runs Completed" value={save.stats.runsCompleted} />
                <MiniStat label="Enemies Slain" value={save.stats.enemiesDefeated} />
                <MiniStat label="Bosses Defeated" value={save.stats.bossesDefeated} accent="#c084fc" />
                <MiniStat label="Best Level" value={save.stats.bestRunLevel} accent="#38bdf8" />
                <MiniStat label="Coins Earned" value={save.stats.coinsEarned} accent="#fbbf24" />
                <MiniStat label="Attacks Dodged" value={save.stats.attacksDodged} accent="#2dd4bf" />
                <MiniStat label="Elites Flawless" value={save.stats.untouchedElites} />
              </div>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider mb-2">
                Relics Discovered ({save.discoveredRelics.length}/{RELIC_POOL.length})
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {RELIC_POOL.map((r) => {
                  const found = save.discoveredRelics.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center gap-2.5 bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl px-3 py-2.5"
                      style={{ opacity: found ? 1 : 0.55 }}
                    >
                      <span
                        className="w-8 h-8 rounded-xl border-2 border-[#12182b] flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: found ? `${r.accent}2c` : '#0f182c',
                          color: found ? r.accent : '#64789c',
                        }}
                      >
                        {found ? (
                          <RelicIcon icon={r.icon} className="w-5 h-5" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-display font-bold text-[#fffdf7] truncate">
                          {found ? r.name : 'Undiscovered'}
                        </div>
                        <div className="text-[10px] font-bold text-[#8fa6c9] capitalize">
                          {r.rarity}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PermanentUpgradesScreen: React.FC<{
  save: SaveData;
  onBuy: (id: PermanentUpgradeDef['id']) => void;
  onBack: () => void;
}> = ({ save, onBuy, onBack }) => (
  <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#132238] p-4 sm:p-6">
    <div className="rf-panel rf-animate-in w-full max-w-4xl rounded-3xl p-5 sm:p-7 flex flex-col gap-5 max-h-[94dvh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#12182b]/60 pb-3">
        <div>
          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
            style={{ textShadow: '0 3px 0 #12182b' }}
          >
            Permanent Upgrades
          </h2>
          <p className="text-xs text-[#c7d6ee] font-medium mt-0.5">
            Spend Rift Shards earned across runs. These bonuses apply permanently to every new descent.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-sm font-display font-bold text-[#ffe066] font-mono-num flex items-center gap-1.5 bg-[#16233d] border-2 border-[#12182b] rounded-2xl px-3 py-1.5">
            <Sparkles className="w-4 h-4 text-[#c084fc]" />
            {save.shards} Shards
          </div>
          <button
            type="button"
            onClick={onBack}
            className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {PERMANENT_UPGRADES.map((def) => {
          const level = save.permanentUpgrades[def.id] || 0;
          const maxed = level >= def.maxLevel;
          const cost = getPermanentUpgradeCost(def, level);
          const canAfford = !maxed && save.shards >= cost;
          return (
            <div
              key={def.id}
              className="rf-card rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className="font-display text-base font-bold text-[#fffdf7]"
                    style={{ textShadow: '0 1.5px 0 #12182b' }}
                  >
                    {def.name}
                  </h3>
                  <span className="text-xs font-bold font-mono-num text-[#fbbf24]">
                    {level}/{def.maxLevel}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#c084fc] mt-0.5">{def.perLevelLabel}</div>
                <p className="text-xs text-[#c7d6ee] font-medium mt-1.5 leading-relaxed">
                  {def.description}
                </p>

                {/* Segmented level pips */}
                <div className="flex gap-1.5 mt-3">
                  {Array.from({ length: def.maxLevel }).map((_, i) => (
                    <div
                      key={i}
                      className="h-2.5 flex-1 rounded-full border-2 border-[#12182b]"
                      style={{
                        backgroundColor: i < level ? '#fbbf24' : '#142038',
                      }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuy(def.id)}
                className={`w-full py-2.5 rounded-xl text-xs font-display font-bold transition-all min-h-[42px] ${
                  maxed
                    ? 'bg-[#172844] text-[#2dd4bf] border-2 border-[#12182b] cursor-default'
                    : canAfford
                      ? 'rf-btn-primary cursor-pointer'
                      : 'bg-[#16233d] text-[#7c94b8] border-2 border-[#12182b] cursor-not-allowed'
                }`}
              >
                {maxed ? 'Maxed Out' : `Upgrade (${cost} Shards)`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

export const AchievementsScreen: React.FC<{
  save: SaveData;
  onBack: () => void;
}> = ({ save, onBack }) => {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const unlockedCount = ACHIEVEMENTS.filter((a) => save.achievements[a.id]?.unlocked).length;
  const visible = ACHIEVEMENTS.filter((a) => {
    const isUnlocked = Boolean(save.achievements[a.id]?.unlocked);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#132238] p-4 sm:p-6">
      <div className="rf-panel rf-animate-in w-full max-w-5xl rounded-3xl p-5 sm:p-7 flex flex-col gap-4 max-h-[94dvh]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#12182b]/60 pb-3">
          <div>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
              style={{ textShadow: '0 3px 0 #12182b' }}
            >
              Achievements
            </h2>
            <div className="text-xs font-bold text-[#c7d6ee] font-mono-num">
              {unlockedCount} / {ACHIEVEMENTS.length} Unlocked
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#15223a] rounded-2xl border-[2.5px] border-[#12182b]">
              {(['all', 'unlocked', 'locked'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-xs font-display font-bold rounded-xl capitalize cursor-pointer transition-all min-h-[36px] ${
                    filter === f
                      ? 'bg-gradient-to-b from-[#ffe066] to-[#f59e0b] text-[#1b142c] border-2 border-[#1b142c]'
                      : 'text-[#c7d6ee] hover:text-[#fffdf7] border-2 border-transparent'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onBack}
              className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Title</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto pr-1">
          {visible.map((def) => {
            const state = save.achievements[def.id];
            const unlocked = Boolean(state?.unlocked);
            const currentVal = Math.min(
              def.target,
              Math.max(state?.progress || 0, getAchievementMetricValue(save, def.metric))
            );
            const pct = Math.min(100, Math.round((currentVal / def.target) * 100));

            return (
              <div
                key={def.id}
                className={`rounded-2xl p-4 border-[2.5px] flex flex-col gap-2.5 ${
                  unlocked
                    ? 'bg-gradient-to-b from-[#2f4570] to-[#233457] border-[#fbbf24] shadow-[0_3px_0_#12182b]'
                    : 'bg-[#16233d] border-[#12182b]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={unlocked ? 'text-[#fbbf24]' : 'text-[#6c83a6]'}>
                      {unlocked ? (
                        <Award className="w-5 h-5" />
                      ) : (
                        <RotateCcw className="w-4 h-4 opacity-60" />
                      )}
                    </span>
                    <h3
                      className="font-display text-sm font-bold text-[#fffdf7]"
                      style={{ textShadow: '0 1.5px 0 #12182b' }}
                    >
                      {def.name}
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold font-mono-num text-[#ffe066] shrink-0">
                    +{def.rewardShards}
                  </span>
                </div>

                <p className="text-xs text-[#c7d6ee] font-medium leading-relaxed">
                  {def.description}
                </p>

                <div className="mt-auto pt-1 flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px] font-bold font-mono-num text-[#9fb6d9]">
                    <span>{unlocked ? 'Completed' : def.conditionLabel}</span>
                    <span>
                      {currentVal}/{def.target}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#10192b] border-2 border-[#0b1220] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: unlocked ? '#fbbf24' : '#38bdf8',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const MiniStat: React.FC<{ label: string; value: string | number; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="flex flex-col">
    <span className="text-[11px] font-bold text-[#8fa6c9]">{label}</span>
    <span
      className="text-sm sm:text-base font-display font-bold font-mono-num"
      style={{ color: accent || '#fffdf7', textShadow: '0 1.5px 0 #12182b' }}
    >
      {value}
    </span>
  </div>
);
