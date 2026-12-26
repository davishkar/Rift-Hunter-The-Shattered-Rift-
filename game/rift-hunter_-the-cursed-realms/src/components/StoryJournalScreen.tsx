import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Lock,
  PlayCircle,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  LORE_ENTRIES,
  NAMED_GUARDIANS,
  STORY_CHAPTERS,
  STORY_MILESTONES,
  STORY_REWARDS,
} from '../game/story';
import { ASSET_PATHS, SaveData, StoryChapterId } from '../game/types';

interface StoryJournalScreenProps {
  save: SaveData;
  onReplayScene: (sceneId: string) => void;
  onBack: () => void;
}

export const StoryJournalScreen: React.FC<StoryJournalScreenProps> = ({
  save,
  onReplayScene,
  onBack,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<StoryChapterId>(
    save.story.currentChapter || 1
  );

  const chapter =
    STORY_CHAPTERS.find((c) => c.id === selectedChapter) ?? STORY_CHAPTERS[0];
  const chapterMilestones = STORY_MILESTONES.filter((m) => m.chapter === selectedChapter);
  const chapterLore = LORE_ENTRIES.filter((l) => l.chapter === selectedChapter);

  const completedTotal = save.story.completedMilestones.length;
  const loreTotal = save.story.discoveredLore.length;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#132238] p-3 sm:p-5">
      <div className="rf-panel rf-animate-in w-full max-w-5xl rounded-3xl p-4 sm:p-6 flex flex-col gap-4 max-h-[94dvh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#12182b]/60 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl overflow-hidden border-[2.5px] border-[#c084fc] bg-[#15223a] shrink-0">
              <img
                src={ASSET_PATHS.heartCrest}
                alt="Heart of the Rift"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-110"
              />
            </div>
            <div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7] leading-tight"
                style={{ textShadow: '0 3px 0 #12182b' }}
              >
                Story Journal
              </h2>
              <div className="flex items-center gap-2.5 text-xs font-bold text-[#c7d6ee] font-mono-num">
                <span className="text-[#2dd4bf]">
                  {completedTotal}/{STORY_MILESTONES.length} Milestones
                </span>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span className="text-[#c084fc]">
                  {loreTotal}/{LORE_ENTRIES.length} Lore Fragments
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="rf-btn-secondary px-3.5 py-2 rounded-2xl text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>

        {/* Chapter Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {STORY_CHAPTERS.map((ch) => {
            const active = ch.id === selectedChapter;
            const msInCh = STORY_MILESTONES.filter((m) => m.chapter === ch.id);
            const doneInCh = msInCh.filter((m) =>
              save.story.completedMilestones.includes(m.id)
            ).length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChapter(ch.id)}
                className={`text-left rounded-2xl px-3.5 py-2.5 border-[2.5px] transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-[#2f4570] to-[#233457] shadow-[0_3px_0_#12182b]'
                    : 'bg-[#16233d] border-[#12182b] hover:border-[#38bdf8]/60'
                }`}
                style={{ borderColor: active ? ch.accent : '#12182b' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-display font-bold uppercase tracking-wider"
                    style={{ color: ch.accent }}
                  >
                    Chapter {ch.numeral}
                  </span>
                  <span className="text-[10px] font-bold font-mono-num text-[#c7d6ee]">
                    {doneInCh}/{msInCh.length}
                  </span>
                </div>
                <div className="font-display text-xs sm:text-sm font-bold text-[#fffdf7] truncate mt-0.5">
                  {ch.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-4">
          {/* Chapter Summary Card */}
          <div
            className="bg-[#16233d] border-[2.5px] rounded-2xl p-4 flex flex-col gap-1.5"
            style={{ borderColor: chapter.accent }}
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" style={{ color: chapter.accent }} />
              <span
                className="font-display text-sm font-bold"
                style={{ color: chapter.accent }}
              >
                Chapter {chapter.numeral}: {chapter.title}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#e6f0ff] font-semibold leading-relaxed">
              {chapter.summary}
            </p>
          </div>

          {/* Two-column Milestones & Lore */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Milestones / Replayable Scenes */}
            <div className="flex flex-col gap-2">
              <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider">
                Chapter Milestones &amp; Scenes
              </h3>
              {chapterMilestones.map((ms) => {
                const done =
                  save.story.completedMilestones.includes(ms.id) ||
                  (ms.id === 'ms_opening' && save.story.openingSeen);
                const reward = ms.rewardId ? STORY_REWARDS[ms.rewardId] : null;
                return (
                  <div
                    key={ms.id}
                    className={`rounded-2xl p-3.5 border-[2.5px] flex items-center justify-between gap-3 ${
                      done
                        ? 'bg-[#213358] border-[#2dd4bf]/80'
                        : 'bg-[#16233d] border-[#12182b] opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 shrink-0">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#4ade80]" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#64789c]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-xs sm:text-sm font-bold text-[#fffdf7] truncate">
                          {ms.title}
                        </div>
                        <div className="text-[11px] font-semibold text-[#9fb6d9] leading-snug mt-0.5">
                          {done ? 'Scene unlocked' : ms.conditionHint}
                        </div>
                        {reward && (
                          <div className="text-[10px] font-bold text-[#ffe066] mt-1 flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {reward.label} (+{reward.shards} Shards)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {done && (
                      <button
                        type="button"
                        onClick={() => onReplayScene(ms.sceneId)}
                        className="rf-btn-secondary px-3 py-1.5 rounded-xl text-[11px] font-display font-bold flex items-center gap-1 cursor-pointer shrink-0 min-h-[36px]"
                      >
                        <PlayCircle className="w-3.5 h-3.5 text-[#38bdf8]" />
                        <span>Replay</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Lore Fragments */}
            <div className="flex flex-col gap-2">
              <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider">
                Lore Fragments
              </h3>
              {chapterLore.map((entry) => {
                const found = save.story.discoveredLore.includes(entry.id);
                return (
                  <div
                    key={entry.id}
                    className={`rounded-2xl p-3.5 border-[2.5px] flex flex-col gap-1.5 ${
                      found
                        ? 'bg-[#213358] border-[#c084fc]/80'
                        : 'bg-[#16233d] border-[#12182b] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs sm:text-sm font-bold text-[#fffdf7] flex items-center gap-1.5">
                        {!found && <Lock className="w-3.5 h-3.5 text-[#64789c]" />}
                        <span>{found ? entry.title : 'Locked Fragment'}</span>
                      </span>
                      <span className="text-[10px] font-bold text-[#9fb6d9]">
                        {found ? entry.sourceLabel : 'Undiscovered'}
                      </span>
                    </div>
                    <p className="text-xs text-[#d7e6ff] font-medium leading-relaxed">
                      {found ? entry.body : entry.lockedHint}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Named Guardians Roster */}
          <div className="flex flex-col gap-2 pt-1">
            <h3 className="font-display text-xs font-semibold text-[#fbbf24] uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Named Guardians of the Rift</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {NAMED_GUARDIANS.map((g) => {
                const met =
                  save.story.encounteredGuardians.includes(g.id) ||
                  (g.id === 'malakor' && save.stats.bossesDefeated > 0);
                const portrait =
                  g.portraitKey === 'warden'
                    ? ASSET_PATHS.bossPortrait
                    : ASSET_PATHS.guardianPortrait;
                return (
                  <div
                    key={g.id}
                    className={`rounded-2xl p-3 border-[2.5px] flex items-center gap-3 ${
                      met
                        ? 'bg-[#1f3052] border-[#12182b]'
                        : 'bg-[#141f36] border-[#12182b] opacity-70'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-xl overflow-hidden border-[2.5px] shrink-0 bg-[#10192b]"
                      style={{ borderColor: met ? g.accent : '#334155' }}
                    >
                      <img
                        src={portrait}
                        alt={met ? g.name : 'Unknown Guardian'}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${!met ? 'grayscale opacity-50' : ''}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="font-display text-xs font-bold truncate"
                        style={{ color: met ? g.accent : '#8fa6c9' }}
                      >
                        {met ? g.name : 'Unknown Guardian'}
                      </div>
                      <div className="text-[10px] font-bold text-[#c7d6ee] truncate">
                        {met ? g.title : 'Not yet encountered'}
                      </div>
                      <div className="text-[10px] text-[#9fb6d9] leading-snug mt-0.5 line-clamp-2">
                        {met ? `“${g.introLine}”` : g.loreHint}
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
  );
};
