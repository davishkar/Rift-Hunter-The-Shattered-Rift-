import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Clock,
  Coins,
  Crown,
  Flame,
  Lock,
  Play,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  PROFILE_PORTRAITS,
  PROFILE_TITLES,
  RELIC_POOL,
  computeEffectiveBaseStats,
  computePlayerRank,
  getPortraitSrc,
  getTitleLabel,
} from '../game/data';
import { STORY_MILESTONES } from '../game/story';
import { parseSeedInput } from '../game/rng';
import { ProfilePortraitId, SaveData } from '../game/types';
import { RelicIcon } from './Icons';

interface PlayerProfileScreenProps {
  save: SaveData;
  onSelectPortrait: (id: ProfilePortraitId) => void;
  onSelectTitle: (id: string) => void;
  onStartSeededRun: (seed: number | null) => void;
  onOpenUpgrades: () => void;
  onOpenStory: () => void;
  onResetProfile: () => void;
  onBack: () => void;
}

function formatPlaytime(totalSeconds: number): string {
  if (totalSeconds < 60) return `${Math.floor(totalSeconds)}s`;
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export const PlayerProfileScreen: React.FC<PlayerProfileScreenProps> = ({
  save,
  onSelectPortrait,
  onSelectTitle,
  onStartSeededRun,
  onOpenUpgrades,
  onOpenStory,
  onResetProfile,
  onBack,
}) => {
  const [seedInput, setSeedInput] = useState(save.lastSeed ? String(save.lastSeed) : '');
  const [confirmReset, setConfirmReset] = useState(false);

  const rank = computePlayerRank(save);
  const base = computeEffectiveBaseStats(save);
  const unlockedAchCount = ACHIEVEMENTS.filter((a) => save.achievements[a.id]?.unlocked).length;
  const activePortraitSrc = getPortraitSrc(save.profile.selectedPortraitId);
  const activeTitle = getTitleLabel(save.profile.selectedTitleId);
  const activePortraitIsCrest = save.profile.selectedPortraitId === 'heart';

  const launchSeed = () => {
    const parsed = parseSeedInput(seedInput);
    onStartSeededRun(parsed);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#132238] p-3 sm:p-5">
      <div className="rf-panel rf-animate-in w-full max-w-5xl rounded-3xl p-4 sm:p-6 flex flex-col gap-4 max-h-[94dvh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#12182b]/60 pb-3">
          <div className="flex items-center gap-3">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
              style={{ textShadow: '0 3px 0 #12182b' }}
            >
              Player Profile
            </h2>
            <span className="text-xs font-bold text-[#c084fc] font-mono-num flex items-center gap-1 bg-[#16233d] border-2 border-[#12182b] rounded-xl px-2.5 py-1">
              <Sparkles className="w-3.5 h-3.5" />
              {save.shards} Shards
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="rf-btn-secondary px-3 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <Shield className="w-4 h-4 text-[#c084fc]" />
              <span>Upgrades</span>
            </button>
            <button
              type="button"
              onClick={onOpenStory}
              className="rf-btn-secondary px-3 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <BookOpen className="w-4 h-4 text-[#2dd4bf]" />
              <span>Story Journal</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Menu</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
          {/* Left Identity Column */}
          <div className="md:col-span-4 flex flex-col gap-3.5">
            {/* Active Portrait + Rank Card */}
            <div className="rf-card rounded-3xl p-3.5 flex flex-col gap-3">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-20 h-20 rounded-2xl overflow-hidden border-[3px] border-[#fbbf24] shrink-0 bg-[#16233d]"
                  style={{ boxShadow: '0 4px 0 #12182b' }}
                >
                  <img
                    src={activePortraitSrc}
                    alt={activeTitle}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${activePortraitIsCrest ? 'scale-110' : ''}`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-display font-bold text-[#fbbf24] uppercase tracking-wider">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Rank {rank.rank}</span>
                  </div>
                  <div
                    className="font-display text-lg font-bold text-[#fffdf7] truncate leading-tight mt-0.5"
                    style={{ textShadow: '0 2px 0 #12182b' }}
                  >
                    {activeTitle}
                  </div>
                  <div className="text-xs font-semibold text-[#9fb6d9] truncate">
                    {rank.label}
                  </div>
                </div>
              </div>

              {/* Rank Progress Bar */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px] font-bold font-mono-num text-[#c7d6ee]">
                  <span>Progress to Rank {rank.rank + 1}</span>
                  <span>
                    {rank.xpIntoRank}/{rank.xpForNextRank}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#10192b] border-2 border-[#12182b] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] via-[#2dd4bf] to-[#fbbf24] transition-all duration-300"
                    style={{ width: `${Math.round(rank.progressRatio * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Selectable Portrait Grid */}
            <div className="bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] font-display font-bold uppercase tracking-wider text-[#fbbf24]">
                <span>Portrait</span>
                <span className="text-[#9fb6d9] font-mono-num">
                  {save.profile.unlockedPortraitIds.length}/{PROFILE_PORTRAITS.length}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {PROFILE_PORTRAITS.map((p) => {
                  const unlocked = save.profile.unlockedPortraitIds.includes(p.id);
                  const selected = save.profile.selectedPortraitId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && onSelectPortrait(p.id)}
                      title={unlocked ? p.label : `Locked: ${p.unlockHint}`}
                      className={`relative aspect-square rounded-xl overflow-hidden border-[2.5px] transition-all ${
                        selected
                          ? 'border-[#fbbf24] scale-105 shadow-[0_3px_0_#12182b]'
                          : unlocked
                            ? 'border-[#12182b] hover:border-[#38bdf8] cursor-pointer'
                            : 'border-[#12182b] opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <img
                        src={p.src}
                        alt={p.label}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${p.id === 'heart' ? 'scale-110' : ''} ${!unlocked ? 'grayscale' : ''}`}
                      />
                      {!unlocked && (
                        <div className="absolute inset-0 bg-[#0b1220]/55 flex items-center justify-center">
                          <Lock className="w-3.5 h-3.5 text-[#c7d6ee]" />
                        </div>
                      )}
                      {selected && (
                        <div className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#fbbf24] border border-[#12182b] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-[#1b142c] stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Seeded Run Launcher */}
            <div className="bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3 flex flex-col gap-2">
              <label className="font-display text-xs font-semibold text-[#c7d6ee]">
                Launch Seeded Run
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
                  className="rf-btn-primary px-3.5 py-2 rounded-xl text-xs font-display font-bold flex items-center gap-1 cursor-pointer shrink-0 min-h-[40px]"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Play</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Titles, Local Personal Records, Base Stats, Relics */}
          <div className="md:col-span-8 flex flex-col gap-3.5">
            {/* Local Personal Records */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Local Personal Records</span>
                </h3>
                <span className="text-[10px] font-bold text-[#8fa6c9]">
                  Saved offline on this device
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3.5">
                <RecordTile
                  icon={<Trophy className="w-3.5 h-3.5 text-[#ffe066]" />}
                  label="Best Score"
                  value={save.stats.bestScore.toLocaleString()}
                  accent="#ffe066"
                />
                <RecordTile
                  icon={<Flame className="w-3.5 h-3.5 text-[#38bdf8]" />}
                  label="Highest Room"
                  value={save.stats.highestRoomReached}
                  accent="#38bdf8"
                />
                <RecordTile
                  icon={<Play className="w-3.5 h-3.5 text-[#c7d6ee]" />}
                  label="Runs Started"
                  value={save.stats.runsStarted}
                />
                <RecordTile
                  icon={<Award className="w-3.5 h-3.5 text-[#4ade80]" />}
                  label="Runs Completed"
                  value={save.stats.runsCompleted}
                />
                <RecordTile
                  icon={<Swords className="w-3.5 h-3.5 text-[#ff7a8b]" />}
                  label="Enemies Slain"
                  value={save.stats.enemiesDefeated.toLocaleString()}
                />
                <RecordTile
                  icon={<Skull className="w-3.5 h-3.5 text-[#fbbf24]" />}
                  label="Elites Defeated"
                  value={save.stats.elitesDefeated}
                />
                <RecordTile
                  icon={<Crown className="w-3.5 h-3.5 text-[#c084fc]" />}
                  label="Bosses Defeated"
                  value={save.stats.bossesDefeated}
                  accent="#c084fc"
                />
                <RecordTile
                  icon={<Coins className="w-3.5 h-3.5 text-[#fbbf24]" />}
                  label="Coins Collected"
                  value={save.stats.coinsEarned.toLocaleString()}
                  accent="#fbbf24"
                />
                <RecordTile
                  icon={<Award className="w-3.5 h-3.5 text-[#ffe066]" />}
                  label="Achievements"
                  value={`${unlockedAchCount}/${ACHIEVEMENTS.length}`}
                />
                <RecordTile
                  icon={<BookOpen className="w-3.5 h-3.5 text-[#2dd4bf]" />}
                  label="Story Milestones"
                  value={`${save.story.completedMilestones.length}/${STORY_MILESTONES.length}`}
                />
                <RecordTile
                  icon={<Clock className="w-3.5 h-3.5 text-[#38bdf8]" />}
                  label="Playtime"
                  value={formatPlaytime(save.stats.totalPlaytimeSeconds)}
                />
                <RecordTile
                  icon={<Shield className="w-3.5 h-3.5 text-[#2dd4bf]" />}
                  label="Attacks Dodged"
                  value={save.stats.attacksDodged}
                />
              </div>
            </div>

            {/* Selectable Titles */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider">
                  Profile Titles ({save.profile.unlockedTitleIds.length}/{PROFILE_TITLES.length})
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PROFILE_TITLES.map((t) => {
                  const unlocked = save.profile.unlockedTitleIds.includes(t.id);
                  const selected = save.profile.selectedTitleId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && onSelectTitle(t.id)}
                      className={`text-left rounded-xl px-3 py-2 border-[2.5px] transition-all flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-[#2c426e] border-[#fbbf24] shadow-[0_3px_0_#12182b]'
                          : unlocked
                            ? 'bg-[#16233d] border-[#12182b] hover:border-[#38bdf8] cursor-pointer'
                            : 'bg-[#131e35] border-[#12182b] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className="font-display text-xs font-bold truncate"
                          style={{ color: unlocked ? t.accent : '#8fa6c9' }}
                        >
                          {t.label}
                        </div>
                        <div className="text-[10px] font-semibold text-[#9fb6d9] truncate">
                          {unlocked ? (selected ? 'Equipped' : 'Tap to equip') : t.unlockHint}
                        </div>
                      </div>
                      {selected ? (
                        <Check className="w-4 h-4 text-[#fbbf24] stroke-[3] shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-[#64789c] shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Starting Base Stats & Relics Compact Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div>
                <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider mb-1.5">
                  Base Combat Stats
                </h3>
                <div className="grid grid-cols-3 gap-2 bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3">
                  <MiniStat label="Max HP" value={Math.round(base.maxHp)} accent="#ff5c72" />
                  <MiniStat label="Damage" value={Math.round(base.damage)} accent="#fbbf24" />
                  <MiniStat label="Atk Spd" value={base.attackSpeed.toFixed(2)} accent="#38bdf8" />
                  <MiniStat label="Crit %" value={`${Math.round(base.critChance * 100)}%`} accent="#ffe066" />
                  <MiniStat label="Defense" value={base.defense.toFixed(1)} accent="#2dd4bf" />
                  <MiniStat label="Gold x" value={`${base.goldMultiplier.toFixed(2)}x`} accent="#fbbf24" />
                </div>
              </div>

              <div>
                <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider mb-1.5">
                  Relics Discovered ({save.discoveredRelics.length}/{RELIC_POOL.length})
                </h3>
                <div className="grid grid-cols-3 gap-2 bg-[#16233d] border-[2.5px] border-[#12182b] rounded-2xl p-3">
                  {RELIC_POOL.map((r) => {
                    const found = save.discoveredRelics.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        title={found ? `${r.name}: ${r.effectText}` : 'Undiscovered relic'}
                        className="flex items-center gap-1.5 min-w-0"
                        style={{ opacity: found ? 1 : 0.45 }}
                      >
                        <span
                          className="w-7 h-7 rounded-lg border-2 border-[#12182b] flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: found ? `${r.accent}2c` : '#0f182c',
                            color: found ? r.accent : '#64789c',
                          }}
                        >
                          {found ? <RelicIcon icon={r.icon} className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                        </span>
                        <span className="text-[10px] font-bold text-[#fffdf7] truncate">
                          {found ? r.name : '???'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Reset Profile footer */}
            <div className="border-t-2 border-[#12182b]/60 pt-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold text-[#8fa6c9] font-mono-num">
                {save.lastSeed ? `Last Run Seed #${save.lastSeed}` : 'Offline local profile'}
              </span>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs font-bold text-[#ff8fa0] hover:text-[#ffb3bf] flex items-center gap-1.5 cursor-pointer py-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Profile</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#ff5c72] font-bold">Erase all local progress?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProfile();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1 rounded-xl bg-[#ff5c72] text-[#fffdf7] border-2 border-[#12182b] text-xs font-display font-bold cursor-pointer shadow-[0_2px_0_#12182b]"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1 rounded-xl bg-[#27385c] text-[#fffdf7] border-2 border-[#12182b] text-xs font-display font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const RecordTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
  accent?: string;
}> = ({ icon, label, value, accent }) => (
  <div className="flex flex-col gap-0.5 min-w-0">
    <div className="flex items-center gap-1 text-[10px] font-bold text-[#8fa6c9] truncate">
      {icon}
      <span className="truncate">{label}</span>
    </div>
    <span
      className="text-sm sm:text-base font-display font-bold font-mono-num truncate"
      style={{ color: accent || '#fffdf7', textShadow: '0 1.5px 0 #12182b' }}
    >
      {value}
    </span>
  </div>
);

const MiniStat: React.FC<{ label: string; value: string | number; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="flex flex-col">
    <span className="text-[10px] font-bold text-[#8fa6c9]">{label}</span>
    <span
      className="text-xs sm:text-sm font-display font-bold font-mono-num"
      style={{ color: accent || '#fffdf7', textShadow: '0 1.5px 0 #12182b' }}
    >
      {value}
    </span>
  </div>
);
