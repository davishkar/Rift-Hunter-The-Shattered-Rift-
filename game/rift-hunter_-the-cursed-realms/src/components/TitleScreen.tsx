import React, { useEffect } from 'react';
import { Award, BookOpen, Play, RotateCcw, Settings, Shield, Sparkles, User } from 'lucide-react';
import { ASSET_PATHS, SaveData, ScreenState } from '../game/types';
import { ACHIEVEMENTS, computePlayerRank, getPortraitSrc, getTitleLabel } from '../game/data';
import { HeroShowcaseCanvas } from './HeroShowcaseCanvas';
import { RiftHunterLockup } from './Icons';

interface TitleScreenProps {
  save: SaveData;
  onPlayOrContinue: () => void;
  onNewRunRequest: () => void;
  onNavigate: (screen: ScreenState) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onPlayOrContinue,
  onNewRunRequest,
  onNavigate,
}) => {
  const activeRun = save.activeRun;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPlayOrContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPlayOrContinue]);

  const unlockedCount = ACHIEVEMENTS.filter((a) => save.achievements[a.id]?.unlocked).length;
  const rank = computePlayerRank(save);
  const portraitSrc = getPortraitSrc(save.profile.selectedPortraitId);
  const titleLabel = getTitleLabel(save.profile.selectedTitleId);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#132238]">
      {/* Stylized 2D cartoon key art backdrop */}
      <img
        src={ASSET_PATHS.titleKeyArt}
        alt="Cartoon fantasy landscape with a glowing rift portal"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />

      {/* Soft teal-indigo gradient scrim for crisp foreground legibility */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(14,28,50,0.92) 0%, rgba(18,36,64,0.70) 46%, rgba(18,36,64,0.34) 76%, rgba(14,28,50,0.52) 100%)',
        }}
      />

      <div className="relative z-10 h-full w-full flex flex-col justify-between px-6 py-4 lg:px-12 lg:py-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          {/* Compact Player Identity Pill */}
          <button
            type="button"
            onClick={() => onNavigate('PROFILE')}
            className="flex items-center gap-2.5 bg-[#1b2844]/90 hover:bg-[#24365c] border-[2.5px] border-[#12182b] shadow-[0_3px_0_rgba(14,19,36,0.75)] rounded-2xl pr-3.5 pl-1.5 py-1.5 cursor-pointer transition-colors"
            aria-label="Open Player Profile"
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden border-2 border-[#fbbf24] shrink-0 bg-[#27385c]">
              <img
                src={portraitSrc}
                alt={titleLabel}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover ${save.profile.selectedPortraitId === 'heart' ? 'scale-110' : ''}`}
              />
            </div>
            <div className="text-left leading-tight">
              <div className="font-display text-xs font-bold text-[#fffdf7] truncate max-w-[140px]">
                {titleLabel}
              </div>
              <div className="text-[10px] font-bold text-[#fbbf24] font-mono-num">
                Rank {rank.rank} · {unlockedCount}/{ACHIEVEMENTS.length} Ach
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('UPGRADES')}
              className="rf-btn-secondary hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-bold whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              <Shield className="w-4 h-4 text-[#c084fc]" />
              <span className="font-mono-num text-[#ffe066]">{save.shards} Shards</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('SETTINGS')}
              className="rf-btn-secondary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-bold whitespace-nowrap cursor-pointer min-h-[40px]"
              aria-label="Open Settings"
            >
              <Settings className="w-4 h-4 text-[#fbbf24]" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>

        {/* Center Split: Left Menu Column + Right Animated Hero Showcase */}
        <div className="flex items-center justify-between gap-6 my-auto py-2">
          <div className="max-w-md w-full flex flex-col items-start gap-4">
            <RiftHunterLockup className="rf-float w-[290px] sm:w-[370px] lg:w-[410px] -ml-2 drop-shadow-[0_12px_20px_rgba(12,18,38,0.55)]" />

            {/* Primary Play / Continue Action Stack */}
            <div className="flex flex-wrap items-center gap-2.5 w-full">
              <button
                type="button"
                onClick={onPlayOrContinue}
                className="rf-btn-primary min-w-[215px] flex items-center justify-center gap-2.5 px-6 py-3 rounded-2xl text-base font-display font-bold tracking-wide cursor-pointer min-h-[54px]"
              >
                <Play className="w-5 h-5 fill-current" />
                <div className="flex flex-col items-start leading-tight">
                  <span>{activeRun ? 'Continue Run' : save.story.openingSeen ? 'Play' : 'Begin Journey'}</span>
                  {activeRun && (
                    <span className="text-[10px] font-mono-num font-bold opacity-85">
                      Floor {activeRun.floorNumber} · {activeRun.score.toLocaleString()} pts
                    </span>
                  )}
                </div>
              </button>

              {activeRun && (
                <button
                  type="button"
                  onClick={onNewRunRequest}
                  className="rf-btn-secondary flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-display font-bold cursor-pointer min-h-[54px]"
                  title="Abandon saved run and start fresh"
                >
                  <RotateCcw className="w-4 h-4 text-[#38bdf8]" />
                  <span>New Run</span>
                </button>
              )}
            </div>

            {/* Secondary Menu Buttons */}
            <nav className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onNavigate('STORY')}
                className="rf-btn-secondary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-bold cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                <BookOpen className="w-4 h-4 text-[#2dd4bf]" />
                <span>Story</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('PROFILE')}
                className="rf-btn-secondary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-bold cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                <User className="w-4 h-4 text-[#38bdf8]" />
                <span>Player Profile</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('ACHIEVEMENTS')}
                className="rf-btn-secondary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-display font-bold cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                <Award className="w-4 h-4 text-[#fbbf24]" />
                <span>Achievements</span>
              </button>
            </nav>
          </div>

          {/* Right Animated Cartoon Idle Hero */}
          <div className="hidden md:flex items-center justify-center shrink-0 pr-2 lg:pr-8">
            <HeroShowcaseCanvas className="w-[240px] h-[240px] lg:w-[310px] lg:h-[310px] drop-shadow-[0_14px_24px_rgba(12,18,38,0.45)]" />
          </div>
        </div>

        {/* Bottom Control & Best Score Strip */}
        <div className="flex items-center justify-between gap-4 text-[11px] sm:text-xs font-semibold text-[#d7e6ff]">
          <div className="flex items-center gap-2 truncate">
            <Sparkles className="w-4 h-4 text-[#2dd4bf] shrink-0" />
            <span className="truncate">
              {save.settings.controlScheme === 'easy'
                ? 'Easy Mode: Move & auto-attack · Space/Btn Dodge · E/Btn Nova'
                : 'Manual Mode: WASD Move · Click/J Attack · Space Dodge · E Nova'}
            </span>
          </div>
          {save.stats.bestScore > 0 && (
            <span className="font-mono-num hidden sm:inline text-[#fde047] shrink-0">
              Best: {save.stats.bestScore.toLocaleString()} pts · Rm {save.stats.highestRoomReached}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

