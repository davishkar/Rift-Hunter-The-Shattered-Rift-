import React from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  Award,
  BookOpen,
  Coins,
  Crown,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  ASSET_PATHS,
  ControlScheme,
  RelicDef,
  RunStatsSnapshot,
  UpgradeDef,
} from '../game/types';
import { getRarityColor, getRelicById } from '../game/data';
import { RelicIcon, UpgradeIcon } from './Icons';

export const LevelUpModal: React.FC<{
  level: number;
  choices: UpgradeDef[];
  currentStacks: Record<string, number>;
  onSelect: (id: string) => void;
}> = ({ level, choices, currentStacks, onSelect }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1628]/75 backdrop-blur-[2px] p-4">
    <div className="rf-panel rf-animate-in w-full max-w-4xl rounded-3xl p-5 sm:p-7 flex flex-col gap-5 max-h-[94dvh] overflow-y-auto">
      <div className="text-center">
        <div className="text-xs sm:text-sm text-[#fbbf24] tracking-wider uppercase font-display font-semibold">
          Level {level} Reached
        </div>
        <h2
          className="font-display text-2xl sm:text-4xl font-bold text-[#fffdf7] mt-0.5"
          style={{ textShadow: '0 3px 0 #12182b' }}
        >
          Choose an Upgrade
        </h2>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {choices.map((up) => {
          const rColor = getRarityColor(up.rarity);
          const stacks = currentStacks[up.id] || 0;
          return (
            <button
              key={up.id}
              type="button"
              onClick={() => onSelect(up.id)}
              className="group text-left bg-gradient-to-b from-[#2f4570] to-[#203050] hover:from-[#385285] hover:to-[#273a61] rounded-2xl p-3.5 sm:p-5 border-[3px] transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3 hover:-translate-y-0.5 active:translate-y-1"
              style={{
                borderColor: rColor,
                boxShadow: `0 5px 0 #12182b, inset 0 2px 0 rgba(255,253,247,0.16)`,
              }}
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center border-[2.5px] border-[#12182b] shrink-0 transition-transform group-hover:scale-105"
                    style={{
                      backgroundColor: `${rColor}2c`,
                      color: rColor,
                      boxShadow: '0 3px 0 #12182b, inset 0 2px 0 rgba(255,255,255,0.25)',
                    }}
                  >
                    <UpgradeIcon icon={up.icon} className="w-6 h-6" />
                  </div>
                  <span
                    className="font-display text-xs font-semibold capitalize"
                    style={{ color: rColor, textShadow: '0 1.5px 0 #12182b' }}
                  >
                    {up.rarity}
                  </span>
                </div>

                <div>
                  <h3
                    className="font-display text-base sm:text-lg font-bold text-[#fffdf7] leading-snug"
                    style={{ textShadow: '0 2px 0 #12182b' }}
                  >
                    {up.name}
                  </h3>
                  <div className="text-xs sm:text-sm font-bold text-[#ffe066] mt-0.5">
                    {up.statLabel}
                  </div>
                </div>

                <p className="text-xs text-[#c7d6ee] leading-relaxed hidden sm:block font-medium">
                  {up.description}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] font-bold text-[#9fb6d9] font-mono-num pt-2.5 border-t-2 border-[#12182b]/50">
                <span>Rank</span>
                <span className="text-[#fffdf7]">
                  {stacks + 1} / {up.maxStacks}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

export const RelicModal: React.FC<{
  choices: RelicDef[];
  ownedRelics: string[];
  onSelect: (id: string) => void;
}> = ({ choices, ownedRelics, onSelect }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1628]/80 backdrop-blur-[2px] p-4">
    <div className="rf-panel rf-animate-in w-full max-w-4xl rounded-3xl p-5 sm:p-7 flex flex-col gap-5 max-h-[94dvh] overflow-y-auto">
      <div className="text-center">
        <div className="text-xs sm:text-sm text-[#c084fc] tracking-wider uppercase font-display font-semibold">
          Elite Champion Vanquished
        </div>
        <h2
          className="font-display text-2xl sm:text-4xl font-bold text-[#fffdf7] mt-0.5"
          style={{ textShadow: '0 3px 0 #12182b' }}
        >
          Claim a Cursed Relic
        </h2>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {choices.map((relic) => {
          const owned = ownedRelics.includes(relic.id);
          return (
            <button
              key={relic.id}
              type="button"
              onClick={() => onSelect(relic.id)}
              className="group text-left bg-gradient-to-b from-[#333c6e] to-[#21274a] hover:from-[#3d4782] hover:to-[#29315c] rounded-2xl p-3.5 sm:p-5 border-[3px] transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3 hover:-translate-y-0.5 active:translate-y-1"
              style={{
                borderColor: relic.accent,
                boxShadow: '0 5px 0 #12182b, inset 0 2px 0 rgba(255,253,247,0.16)',
              }}
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center border-[3px] border-[#12182b] shrink-0 transition-transform group-hover:scale-105 group-hover:-rotate-3"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, ${relic.accent}45, #171d36 85%)`,
                      color: relic.accent,
                      boxShadow: '0 4px 0 #12182b, inset 0 2px 0 rgba(255,255,255,0.28)',
                    }}
                  >
                    <RelicIcon icon={relic.icon} className="w-9 h-9 sm:w-10 sm:h-10" />
                  </div>
                  <span
                    className="font-display text-xs font-semibold capitalize"
                    style={{ color: relic.accent, textShadow: '0 1.5px 0 #12182b' }}
                  >
                    {relic.rarity}
                  </span>
                </div>

                <h3
                  className="font-display text-base sm:text-xl font-bold text-[#fffdf7] leading-snug"
                  style={{ textShadow: '0 2px 0 #12182b' }}
                >
                  {relic.name}
                </h3>

                <div className="text-xs text-[#e6f0ff] leading-relaxed font-semibold">
                  {relic.effectText}
                </div>

                <div className="text-xs text-[#ff8fa0] leading-relaxed font-bold bg-[#181f36]/80 border-2 border-[#12182b] rounded-xl px-2.5 py-1.5">
                  Curse: {relic.tradeoffText}
                </div>
              </div>

              <div className="text-[11px] font-bold text-[#b8cceb] pt-2 border-t-2 border-[#12182b]/50">
                {owned ? 'Already held' : relic.stackNote}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  controlScheme: ControlScheme;
  seed: number;
  onResume: () => void;
  onRestart: () => void;
  onToggleScheme: (scheme: ControlScheme) => void;
  onOpenSettings: () => void;
  onExitMenu: () => void;
}> = ({
  controlScheme,
  seed,
  onResume,
  onRestart,
  onToggleScheme,
  onOpenSettings,
  onExitMenu,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1628]/72 backdrop-blur-[2px] p-4">
    <div className="rf-panel rf-animate-in w-full max-w-md rounded-3xl p-6 flex flex-col gap-5">
      <div className="text-center">
        <h2
          className="font-display text-3xl font-bold text-[#fffdf7]"
          style={{ textShadow: '0 3px 0 #12182b' }}
        >
          Paused
        </h2>
        <div className="text-xs text-[#9fb6d9] font-mono-num font-bold mt-1">
          Run Seed #{seed}
        </div>
      </div>

      {/* Quick Control Scheme Switcher */}
      <div className="flex flex-col gap-2">
        <span className="font-display text-xs font-semibold text-[#c7d6ee]">
          Control Scheme
        </span>
        <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#15223a] rounded-2xl border-[2.5px] border-[#12182b]">
          <button
            type="button"
            onClick={() => onToggleScheme('easy')}
            className={`py-2.5 px-3 rounded-xl text-xs font-display font-bold cursor-pointer transition-all min-h-[40px] ${
              controlScheme === 'easy'
                ? 'bg-gradient-to-b from-[#ffe066] to-[#f59e0b] text-[#1b142c] border-2 border-[#1b142c] shadow-[0_2px_0_#924e04]'
                : 'text-[#c7d6ee] hover:text-[#fffdf7] border-2 border-transparent'
            }`}
          >
            Easy (Auto-Attack)
          </button>
          <button
            type="button"
            onClick={() => onToggleScheme('manual')}
            className={`py-2.5 px-3 rounded-xl text-xs font-display font-bold cursor-pointer transition-all min-h-[40px] ${
              controlScheme === 'manual'
                ? 'bg-gradient-to-b from-[#ffe066] to-[#f59e0b] text-[#1b142c] border-2 border-[#1b142c] shadow-[0_2px_0_#924e04]'
                : 'text-[#c7d6ee] hover:text-[#fffdf7] border-2 border-transparent'
            }`}
          >
            Manual Combat
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="rf-btn-primary w-full py-3 rounded-2xl text-sm font-display font-bold flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Resume</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="rf-btn-secondary py-2.5 rounded-2xl text-xs font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
          >
            <Settings className="w-4 h-4 text-[#fbbf24]" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="rf-btn-secondary py-2.5 rounded-2xl text-xs font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
          >
            <RotateCcw className="w-4 h-4 text-[#38bdf8]" />
            <span>Restart</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onExitMenu}
          className="text-xs font-bold text-[#9fb6d9] hover:text-[#fffdf7] py-2 cursor-pointer transition-colors"
        >
          Save &amp; Return to Main Menu
        </button>
      </div>
    </div>
  </div>
);

export const ResultsModal: React.FC<{
  summary: RunStatsSnapshot;
  onRetry: () => void;
  onOpenUpgrades: () => void;
  onExitMenu: () => void;
}> = ({ summary, onRetry, onOpenUpgrades, onExitMenu }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1628]/80 backdrop-blur-[2px] p-4">
    <div className="rf-panel rf-animate-in w-full max-w-2xl rounded-3xl p-6 sm:p-7 flex flex-col gap-5 max-h-[94dvh] overflow-y-auto">
      <div className="flex items-center gap-4">
        <div
          className="w-14 h-14 rounded-2xl bg-gradient-to-b from-[#ff7a8d] to-[#e11d48] border-[3px] border-[#12182b] flex items-center justify-center text-[#fffdf7] shrink-0"
          style={{ boxShadow: '0 4px 0 #12182b, inset 0 2px 0 rgba(255,255,255,0.35)' }}
        >
          <Skull className="w-7 h-7" />
        </div>
        <div>
          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
            style={{ textShadow: '0 3px 0 #12182b' }}
          >
            Fallen in the Rift
          </h2>
          <div className="text-xs text-[#c7d6ee] font-mono-num font-bold mt-0.5">
            Floor {summary.floorNumber} · Seed #{summary.seed} · Survived {formatTime(summary.elapsedSeconds)}
          </div>
        </div>
      </div>

      {/* Score Banner */}
      <div className="bg-gradient-to-r from-[#213358] via-[#2c3b6e] to-[#213358] border-[3px] border-[#12182b] rounded-2xl px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Trophy className="w-7 h-7 text-[#ffe066] shrink-0" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9fb6d9]">
              Final Score
            </div>
            <div
              className="font-display text-2xl sm:text-3xl font-bold text-[#ffe066] font-mono-num leading-none"
              style={{ textShadow: '0 2px 0 #12182b' }}
            >
              {summary.score.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="text-right">
          {summary.isNewBestScore ? (
            <div className="font-display text-xs sm:text-sm font-bold text-[#4ade80]">
              NEW PERSONAL BEST!
            </div>
          ) : (
            <div className="text-xs font-bold text-[#c7d6ee] font-mono-num">
              Best: {Math.max(summary.previousBestScore, summary.score).toLocaleString()}
            </div>
          )}
          <div className="text-[11px] font-bold text-[#38bdf8] font-mono-num">
            Peak Combo {summary.comboPeak.toFixed(1)}x
          </div>
        </div>
      </div>

      {/* Run Summary Stats Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 bg-[#15223a] rounded-2xl p-4 border-[2.5px] border-[#12182b]">
        <StatTile label="Level" value={summary.level} accent="#38bdf8" />
        <StatTile label="Rooms" value={summary.totalRoomsClearedAllFloors} />
        <StatTile label="Slain" value={summary.kills} />
        <StatTile label="Elites" value={summary.elitesDefeated} />
        <StatTile label="Coins" value={summary.coins} accent="#fbbf24" />
        <StatTile label="Shards" value={`+${summary.shardsEarned}`} accent="#c084fc" />
      </div>

      {summary.storyFragmentsFound.length > 0 && (
        <div className="flex items-center gap-2 text-xs font-bold text-[#2dd4bf] bg-[#162742] border-2 border-[#2dd4bf]/60 rounded-xl px-3.5 py-2">
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>
            {summary.storyFragmentsFound.length} Story Lore Fragment{summary.storyFragmentsFound.length > 1 ? 's' : ''} Recorded in Journal
          </span>
        </div>
      )}

      {summary.relics.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#c7d6ee]">
          <span className="text-[#8fa6c9]">Relics carried:</span>
          {summary.relics.map((id) => {
            const r = getRelicById(id);
            if (!r) return null;
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 bg-[#15223a] border-2 border-[#12182b] rounded-xl px-2.5 py-1"
                style={{ color: r.accent }}
              >
                <RelicIcon icon={r.icon} className="w-4 h-4" />
                <span>{r.name}</span>
              </span>
            );
          })}
        </div>
      )}

      {summary.newAchievements.length > 0 && (
        <div className="bg-[#1b2c4b] border-[2.5px] border-[#fbbf24] rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#ffe066]">
            <Award className="w-4 h-4" />
            <span>Achievements Unlocked</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[#fffdf7]">
            {summary.newAchievements.map((a) => (
              <span key={a.id}>
                {a.name} (+{a.rewardShards} Shards)
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onRetry}
          className="rf-btn-primary py-3 rounded-2xl text-sm font-display font-bold flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
        >
          <RotateCcw className="w-4 h-4" />
          <span>New Run</span>
        </button>
        <button
          type="button"
          onClick={onOpenUpgrades}
          className="rf-btn-secondary py-3 rounded-2xl text-sm font-display font-semibold flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
        >
          <Sparkles className="w-4 h-4 text-[#c084fc]" />
          <span>Spend Shards</span>
        </button>
        <button
          type="button"
          onClick={onExitMenu}
          className="rf-btn-secondary py-3 rounded-2xl text-sm font-display font-semibold cursor-pointer min-h-[46px]"
        >
          Main Menu
        </button>
      </div>
    </div>
  </div>
);

export const BossVictoryModal: React.FC<{
  summary: RunStatsSnapshot;
  onContinueDeeper: () => void;
  onOpenUpgrades: () => void;
  onExitMenu: () => void;
}> = ({ summary, onContinueDeeper, onOpenUpgrades, onExitMenu }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1628]/80 backdrop-blur-[2px] p-4">
    <div
      className="rf-panel rf-animate-in w-full max-w-2xl rounded-3xl p-6 sm:p-7 flex flex-col gap-5 max-h-[94dvh] overflow-y-auto"
      style={{ borderColor: '#fbbf24' }}
    >
      <div className="flex items-center gap-4">
        <div
          className="w-18 h-18 rounded-2xl overflow-hidden border-[3px] border-[#fbbf24] shrink-0 bg-[#15223a]"
          style={{ boxShadow: '0 4px 0 #12182b' }}
        >
          <img
            src={ASSET_PATHS.bossPortrait}
            alt="Malakor, The Rift Warden"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-display font-semibold text-[#ffe066] tracking-wider uppercase">
            <Crown className="w-4 h-4" />
            <span>Floor {summary.floorNumber} Cleared</span>
          </div>
          <h2
            className="font-display text-2xl sm:text-4xl font-bold text-[#fffdf7]"
            style={{ textShadow: '0 3px 0 #12182b' }}
          >
            Malakor Defeated
          </h2>
          <div className="text-xs text-[#c7d6ee] font-mono-num font-bold mt-0.5">
            Seed #{summary.seed} · Time {formatTime(summary.elapsedSeconds)} · Combo Peak {summary.comboPeak.toFixed(1)}x
          </div>
        </div>
      </div>

      {/* Reward Reveal Strip */}
      <div
        className="bg-gradient-to-r from-[#213358] via-[#2c3b6e] to-[#213358] border-[3px] border-[#12182b] rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center"
        style={{ boxShadow: 'inset 0 2px 0 rgba(255,253,247,0.14)' }}
      >
        <div>
          <div className="text-[10px] font-bold text-[#c7d6ee] uppercase">Score</div>
          <div
            className="font-display text-xl sm:text-2xl font-bold text-[#ffe066] font-mono-num"
            style={{ textShadow: '0 2px 0 #12182b' }}
          >
            {summary.score.toLocaleString()}
          </div>
          {summary.isNewBestScore && (
            <div className="text-[10px] font-display font-bold text-[#4ade80]">NEW BEST!</div>
          )}
        </div>
        <div>
          <div className="text-[10px] font-bold text-[#c7d6ee] uppercase">Shards</div>
          <div
            className="font-display text-xl sm:text-2xl font-bold text-[#c084fc] font-mono-num"
            style={{ textShadow: '0 2px 0 #12182b' }}
          >
            +{summary.shardsEarned}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-bold text-[#c7d6ee] uppercase">Gold</div>
          <div
            className="font-display text-xl sm:text-2xl font-bold text-[#fbbf24] font-mono-num flex items-center justify-center gap-1"
            style={{ textShadow: '0 2px 0 #12182b' }}
          >
            <Coins className="w-4 h-4" />
            {summary.coins}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-bold text-[#c7d6ee] uppercase">Level</div>
          <div
            className="font-display text-xl sm:text-2xl font-bold text-[#38bdf8] font-mono-num"
            style={{ textShadow: '0 2px 0 #12182b' }}
          >
            {summary.level}
          </div>
        </div>
      </div>

      {summary.storyFragmentsFound.length > 0 && (
        <div className="flex items-center gap-2 text-xs font-bold text-[#2dd4bf] bg-[#162742] border-2 border-[#2dd4bf]/60 rounded-xl px-3.5 py-2">
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>
            {summary.storyFragmentsFound.length} Story Lore Fragment{summary.storyFragmentsFound.length > 1 ? 's' : ''} Recorded in Journal
          </span>
        </div>
      )}

      {summary.newAchievements.length > 0 && (
        <div className="bg-[#1b2c4b] border-[2.5px] border-[#fbbf24] rounded-2xl p-3.5 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#ffe066]">
            <Award className="w-4 h-4" />
            <span>New Achievements</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[#fffdf7]">
            {summary.newAchievements.map((a) => (
              <span key={a.id}>
                {a.name} (+{a.rewardShards} Shards)
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onContinueDeeper}
          className="rf-btn-primary py-3 rounded-2xl text-sm font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
        >
          <ArrowDownCircle className="w-4 h-4" />
          <span>Floor {summary.floorNumber + 1}</span>
        </button>
        <button
          type="button"
          onClick={onOpenUpgrades}
          className="rf-btn-secondary py-3 rounded-2xl text-sm font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer min-h-[46px]"
        >
          <ShieldAlert className="w-4 h-4 text-[#c084fc]" />
          <span>Upgrades</span>
        </button>
        <button
          type="button"
          onClick={onExitMenu}
          className="rf-btn-secondary py-3 rounded-2xl text-sm font-display font-semibold cursor-pointer min-h-[46px]"
        >
          Main Menu
        </button>
      </div>
    </div>
  </div>
);

export const ConfirmActionModal: React.FC<{
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'gold';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'gold',
  onConfirm,
  onCancel,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#091224]/82 backdrop-blur-[2px] p-4">
    <div className="rf-panel rf-animate-in w-full max-w-md rounded-3xl p-6 flex flex-col gap-4 text-center">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-[#16233d] border-[2.5px] border-[#12182b] flex items-center justify-center">
        <AlertTriangle className={`w-6 h-6 ${tone === 'danger' ? 'text-[#ff5c72]' : 'text-[#fbbf24]'}`} />
      </div>
      <h3
        className="font-display text-xl sm:text-2xl font-bold text-[#fffdf7]"
        style={{ textShadow: '0 2px 0 #12182b' }}
      >
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#d7e6ff] font-semibold leading-relaxed">
        {message}
      </p>
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rf-btn-secondary flex-1 py-2.5 rounded-2xl text-xs font-display font-bold cursor-pointer min-h-[44px]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`flex-1 py-2.5 rounded-2xl text-xs font-display font-bold cursor-pointer min-h-[44px] ${
            tone === 'danger'
              ? 'bg-[#e11d48] hover:bg-[#f43f5e] text-[#fffdf7] border-[2.5px] border-[#12182b] shadow-[0_3px_0_#12182b]'
              : 'rf-btn-primary'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

const StatTile: React.FC<{ label: string; value: string | number; accent?: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="flex flex-col items-center text-center">
    <span className="text-[11px] font-bold text-[#8fa6c9]">{label}</span>
    <span
      className="text-base sm:text-lg font-display font-bold font-mono-num"
      style={{ color: accent || '#fffdf7', textShadow: '0 2px 0 #12182b' }}
    >
      {value}
    </span>
  </div>
);

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
