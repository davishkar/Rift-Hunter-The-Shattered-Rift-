import React from 'react';
import { CheckCircle2, FastForward, Play, Sparkles } from 'lucide-react';
import { TutorialSnapshot } from '../game/types';

interface TutorialOverlayProps {
  tutorial: TutorialSnapshot;
  onAdvance: () => void;
  onSkip: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  tutorial,
  onAdvance,
  onSkip,
}) => {
  // Centered modal card for Step 1 (Welcome) and Step 8 (Completion)
  if (tutorial.modalOpen) {
    const isComplete = tutorial.step === 'complete';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1628]/72 backdrop-blur-[2px] p-4">
        <div className="rf-panel rf-animate-in w-full max-w-lg rounded-3xl p-6 flex flex-col items-center text-center gap-4">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-wider text-[#fbbf24]">
            {isComplete ? <CheckCircle2 className="w-4 h-4 text-[#4ade80]" /> : <Sparkles className="w-4 h-4" />}
            <span>
              Step {tutorial.stepIndex} of {tutorial.totalSteps}
              {tutorial.isReplay ? ' · Tutorial Replay' : ''}
            </span>
          </div>

          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-[#fffdf7]"
            style={{ textShadow: '0 3px 0 #12182b' }}
          >
            {tutorial.title}
          </h2>

          <p className="text-sm sm:text-base text-[#e6f0ff] font-semibold leading-relaxed max-w-md">
            {tutorial.instruction}
          </p>

          <div className="text-xs font-bold text-[#9fb6d9] bg-[#15223a] border-2 border-[#12182b] rounded-xl px-3.5 py-2">
            {tutorial.subHint}
          </div>

          {/* Step progress dots */}
          <div className="flex items-center gap-1.5 py-1">
            {Array.from({ length: tutorial.totalSteps }).map((_, i) => (
              <div
                key={i}
                className="h-2.5 rounded-full border-2 border-[#12182b]"
                style={{
                  width: i + 1 === tutorial.stepIndex ? 22 : 10,
                  backgroundColor: i + 1 <= tutorial.stepIndex ? '#fbbf24' : '#142038',
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-3 w-full pt-1">
            {!isComplete && (
              <button
                type="button"
                onClick={onSkip}
                className="rf-btn-secondary flex-1 py-3 rounded-2xl text-xs font-display font-bold cursor-pointer min-h-[46px]"
              >
                Skip Tutorial
              </button>
            )}
            <button
              type="button"
              onClick={onAdvance}
              className="rf-btn-primary flex-1 py-3 rounded-2xl text-sm font-display font-bold flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {isComplete ? (tutorial.isReplay ? 'Finish Replay' : 'Enter the Rift') : 'Start Training'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Non-blocking floating top guidance banner during active Steps 2–7
  return (
    <div className="pointer-events-none fixed top-3 inset-x-0 z-20 flex justify-center px-4">
      <div className="pointer-events-auto rf-animate-in bg-[#1b2844]/95 border-[3px] border-[#fbbf24] shadow-[0_5px_0_#12182b] rounded-2xl px-4 py-2.5 flex items-center gap-4 max-w-2xl w-full">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-display font-bold text-[#fbbf24] uppercase tracking-wider shrink-0">
              Step {tutorial.stepIndex}/{tutorial.totalSteps}
            </span>
            <span className="font-display text-sm sm:text-base font-bold text-[#fffdf7] truncate">
              {tutorial.title}
            </span>
          </div>
          <div className="text-xs font-bold text-[#d7e6ff] leading-snug mt-0.5">
            {tutorial.instruction}
          </div>
          <div className="text-[11px] font-semibold text-[#8fa6c9] hidden sm:block">
            {tutorial.subHint}
          </div>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="rf-btn-secondary px-3 py-1.5 rounded-xl text-[11px] font-display font-bold flex items-center gap-1 cursor-pointer shrink-0 min-h-[36px]"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>Skip</span>
        </button>
      </div>
    </div>
  );
};
