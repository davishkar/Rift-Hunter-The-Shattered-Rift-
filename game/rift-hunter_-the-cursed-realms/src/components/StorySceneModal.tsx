import React, { useEffect, useState } from 'react';
import { ChevronRight, FastForward, Sparkles } from 'lucide-react';
import { StoryRewardDef, StorySceneDef } from '../game/types';
import { getSpeakerPortrait } from '../game/story';

interface StorySceneModalProps {
  scene: StorySceneDef;
  grantedReward: StoryRewardDef | null;
  onFinish: () => void;
}

export const StorySceneModal: React.FC<StorySceneModalProps> = ({
  scene,
  grantedReward,
  onFinish,
}) => {
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    setLineIdx(0);
  }, [scene.id]);

  const currentLine = scene.lines[Math.min(lineIdx, scene.lines.length - 1)];
  const isLast = lineIdx >= scene.lines.length - 1;
  const portraitSrc = getSpeakerPortrait(currentLine.speaker);

  const handleNext = () => {
    if (isLast) {
      onFinish();
    } else {
      setLineIdx((prev) => prev + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'Escape') {
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#091224]/82 backdrop-blur-[3px] p-4">
      <div className="rf-panel rf-animate-in w-full max-w-3xl rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
        {/* Scene header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#12182b]/60 pb-2.5">
          <div>
            <div
              className="text-xs font-display font-bold uppercase tracking-wider"
              style={{ color: scene.accent }}
            >
              {scene.subtitle}
            </div>
            <h2
              className="font-display text-xl sm:text-2xl font-bold text-[#fffdf7]"
              style={{ textShadow: '0 2px 0 #12182b' }}
            >
              {scene.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="rf-btn-secondary px-3.5 py-2 rounded-xl text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer min-h-[38px]"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Skip</span>
          </button>
        </div>

        {/* Portrait & Speech Box */}
        <div className="flex items-center gap-4">
          <div
            className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border-[3px] shrink-0 bg-[#15223a]"
            style={{
              borderColor: scene.accent,
              boxShadow: '0 5px 0 #12182b',
            }}
          >
            <img
              src={portraitSrc}
              alt={currentLine.speakerName}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${currentLine.speaker === 'narrator' || currentLine.speaker === 'heart' ? 'scale-110' : ''}`}
            />
          </div>

          <div className="flex-1 bg-[#15223a] border-[2.5px] border-[#12182b] rounded-2xl p-4 min-h-[112px] flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2">
                <span
                  className="font-display text-sm sm:text-base font-bold"
                  style={{ color: scene.accent }}
                >
                  {currentLine.speakerName}
                </span>
                <span className="text-[11px] font-bold text-[#8fa6c9]">
                  {currentLine.speakerRole}
                </span>
              </div>
              <p className="text-sm sm:text-base text-[#fffdf7] font-semibold leading-relaxed mt-1.5">
                {currentLine.text}
              </p>
            </div>
          </div>
        </div>

        {/* Optional one-time reward banner on final line */}
        {isLast && grantedReward && (
          <div className="flex items-center justify-center gap-2 bg-[#1f3154] border-2 border-[#fbbf24] rounded-2xl px-4 py-2 text-xs font-display font-bold text-[#ffe066]">
            <Sparkles className="w-4 h-4" />
            <span>
              Story Reward: {grantedReward.label} (+{grantedReward.shards} Shards)
            </span>
          </div>
        )}

        {/* Footer step dots + Next button */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            {scene.lines.map((_, i) => (
              <div
                key={i}
                className="h-2.5 rounded-full border-2 border-[#12182b] transition-all"
                style={{
                  width: i === lineIdx ? 26 : 10,
                  backgroundColor: i <= lineIdx ? scene.accent : '#142038',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="rf-btn-primary px-6 py-2.5 rounded-2xl text-sm font-display font-bold flex items-center gap-1.5 cursor-pointer min-h-[44px]"
          >
            <span>{isLast ? 'Continue' : 'Next'}</span>
            <ChevronRight className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>
    </div>
  );
};
